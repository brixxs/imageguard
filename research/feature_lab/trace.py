"""Fixed, non-blind trace probe for paired clean/protected image references."""
import argparse
import hashlib
import json
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image, ImageOps

N = 1024
SEED = 271226
RADIO = [(234, 322), (365, 288), (785, 284), (876, 350), (906, 460),
         (884, 694), (832, 792), (747, 818), (242, 818), (144, 763),
         (94, 645), (100, 494), (138, 402)]
DEFAULT = [(128, 128), (896, 128), (896, 896), (128, 896)]
LUMA = np.array([.2126, .7152, .0722], dtype=np.float32)
CHROMA = np.array([[1, -1, 0], [1, 1, -2]], dtype=np.float32)
CHROMA /= np.linalg.norm(CHROMA, axis=1, keepdims=True)
PLAN = Path(__file__).with_name("trace-plan.md")


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read(path):
    with Image.open(path) as im:
        if im.width * im.height > 32_000_000:
            raise ValueError(f"{path.name} exceeds 32 megapixels")
        im = ImageOps.exif_transpose(im)
        if im.width != im.height:
            raise ValueError(f"{path.name}: use a square image")
        arr = np.array(im.convert("RGB"), np.float32)
    return cv.resize(arr, (N, N), interpolation=cv.INTER_AREA if len(arr) > N else cv.INTER_LINEAR)


def blur(x, sigma):
    return cv.GaussianBlur(x, (0, 0), sigma)


def gray(rgb):
    return blur(rgb @ LUMA, 2.4).round().astype(np.uint8)


def small(image, size):
    return cv.resize(image, (size, size), interpolation=cv.INTER_AREA)


def standardized(im):
    x = im.astype(np.float32)
    return (x - x.mean()) / max(x.std(), 1e-6)


def grid_search(a, b):
    # Global scale/translation fallback based on a central rectangle of the clean image.
    s = 256
    ac = small(a, s)[64:208, 32:224]
    bc = small(b, s)
    best = (-2, None)
    for k in range(24, 53):
        scale = k / 40
        patch = cv.resize(ac, None, fx=scale, fy=scale, interpolation=cv.INTER_LINEAR)
        corr = cv.matchTemplate(bc, patch, cv.TM_CCOEFF_NORMED)
        _, peak, _, (tx, ty) = cv.minMaxLoc(corr)
        if peak > best[0]:
            best = (peak, np.array([[scale, 0, (tx - 32 * scale) * 4],
                                    [0, scale, (ty - 64 * scale) * 4]], np.float32))
    return best[1]


def geometry(a, b, region):
    cv.setRNGSeed(SEED)
    hypotheses = {"grid": grid_search(a, b)}
    sift = cv.SIFT_create(nfeatures=3000, contrastThreshold=.008)
    ka, da = sift.detectAndCompute(a, None)
    kb, db = sift.detectAndCompute(b, None)
    inliers = 0
    if da is not None and db is not None and len(db) >= 2:
        pairs = cv.BFMatcher(cv.NORM_L2).knnMatch(da, db, k=2)
        good = [i for i, j in pairs if i.distance < .83 * j.distance]
        if len(good) >= 7:
            src = np.float32([ka[i.queryIdx].pt for i in good])
            dst = np.float32([kb[i.trainIdx].pt for i in good])
            m, ok = cv.estimateAffinePartial2D(
                src, dst, method=cv.RANSAC, ransacReprojThreshold=10, maxIters=3000)
            inliers = int(ok.sum()) if ok is not None else 0
            if m is not None and inliers >= 7 and .45 <= np.linalg.norm(m[0, :2]) <= 1.65:
                hypotheses["sift"] = m.astype(np.float32)

    def corr(im):
        return float(np.mean(standardized(a[region]) * standardized(im[region])))

    def warp(m):
        return cv.warpAffine(b, m, (N, N), flags=cv.INTER_LINEAR | cv.WARP_INVERSE_MAP,
                             borderMode=cv.BORDER_REFLECT_101)

    choice = max(hypotheses, key=lambda k: corr(warp(hypotheses[k])))
    m = hypotheses[choice]
    initial = warp(m)
    # Estimate dense flow using only low-frequency luminance at half size.
    def prepare(im):
        return cv.createCLAHE(clipLimit=1.5, tileGridSize=(8, 8)).apply(small(im, N // 2))

    flow = cv.calcOpticalFlowFarneback(prepare(a), prepare(initial), None,
                                      .5, 5, 39, 5, 7, 1.5, 0)
    flow = cv.resize(blur(flow, 3.0), (N, N)) * 2
    yy, xx = np.mgrid[:N, :N].astype(np.float32)
    x, y = xx + flow[:, :, 0], yy + flow[:, :, 1]
    mx = m[0, 0] * x + m[0, 1] * y + m[0, 2]
    my = m[1, 0] * x + m[1, 1] * y + m[1, 2]
    valid = (mx > 20) & (mx < N - 21) & (my > 20) & (my < N - 21)
    fine = cv.remap(b, mx, my, cv.INTER_LINEAR, borderMode=cv.BORDER_REFLECT_101)
    info = dict(method=choice, sift_inliers=inliers, affine=m.tolist(),
                ncc_before=round(corr(initial), 6), ncc_after=round(corr(fine), 6),
                coverage=round(float(valid[region].mean()), 6))
    return mx, my, valid & region, info


def band(im, mode):
    if mode == "subtle":
        x = im @ CHROMA.T
        return blur(x, 1.8) - blur(x, 7.0)
    x = im @ LUMA
    return (blur(x, 3.5) - blur(x, 11.0))[..., None]


def orthogonal_scores(source_band, templ, residue, mask, signs):
    yy, xx = np.nonzero(mask)
    if len(xx) == 0:
        return None
    local = np.zeros(len(xx), np.float64)
    tt = rr = 0.
    for ch in range(templ.shape[-1]):
        s = source_band[..., ch]
        dy, dx = np.gradient(s)
        a = np.column_stack((np.ones(len(xx)), s[mask], dx[mask], dy[mask]))
        tr = np.column_stack((templ[..., ch][mask], residue[..., ch][mask])).astype(np.float64)
        tr -= a @ (np.linalg.pinv(a.T @ a) @ (a.T @ tr))
        t, r = tr.T
        local += t * r
        tt += t @ t
        rr += r @ r
    denom = np.sqrt(tt * rr)
    if denom < 1e-9:
        return None
    weights = np.bincount((yy // 64) * 16 + xx // 64, weights=local, minlength=256) / denom
    measured = weights.sum()
    comparisons = signs @ weights
    return dict(correlation=round(float(measured), 8),
                shuffled_ge=int((comparisons >= measured - 1e-12).sum()),
                shuffle_sd=round(float(comparisons.std()), 8),
                occupied_blocks=int(np.count_nonzero(weights)))


def run(args):
    cv.setNumThreads(1)
    original, clean = read(args.source), read(args.clean)
    raw = {"subtle": args.subtle, "seal": args.seal}
    probes = {mode: (band(original, mode), band(read(path) - clean, mode))
              for mode, path in raw.items() if path is not None}
    if not probes:
        raise ValueError("Supply at least one of --subtle or --seal.")
    region = np.zeros((N, N), np.uint8)
    vertices = RADIO if args.radio else DEFAULT
    cv.fillPoly(region, [np.int32(vertices)], 1)
    a = gray(original)
    signs = np.random.default_rng(SEED).choice([-1., 1.], size=(4095, 256))
    report = dict(plan_sha256=sha(PLAN), script_sha256=sha(Path(__file__)),
                  opencv=cv.__version__, numpy=np.__version__, polygon=vertices,
                  reference_sha256={k: sha(p) for k, p in
                    {"source": args.source, "clean": args.clean, **raw}.items() if p},
                  shuffles=len(signs), seed=SEED, files=[])
    for path in args.candidates:
        candidate = read(path)
        mx, my, mask, info = geometry(a, gray(candidate), region.astype(bool))
        matched = cv.remap(candidate, mx, my, cv.INTER_LINEAR, borderMode=cv.BORDER_REFLECT_101)
        row = dict(name=path.name, sha256=sha(path), geometry=info)
        for mode, (basis, template) in probes.items():
            residue = np.clip(band(matched - original, mode), -6., 6.)
            row[mode] = orthogonal_scores(basis, template, residue, mask, signs)
        report["files"].append(row)
        print(path.name, info["method"], info["ncc_after"], *(row[k] for k in probes), flush=True)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source", type=Path, required=True, help="Clean original for geometry")
    ap.add_argument("--clean", type=Path, required=True, help="Clean rendering, identical frame to templates")
    ap.add_argument("--subtle", type=Path, help="Protected colour rendering")
    ap.add_argument("--seal", type=Path, help="Protected luminance rendering")
    ap.add_argument("--radio", action="store_true", help="Use the study's radio polygon")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("candidates", type=Path, nargs="+")
    run(ap.parse_args())
