"""Build the Study 09 screenshot kit from the frozen study inputs. No network access."""
from pathlib import Path
from hashlib import sha256
import argparse
import csv
import io
import json
import zipfile

HERE = Path(__file__).resolve().parent
IDS = [f'K{i:02}' for i in range(1, 9)]
README = """# ImageGuard · Study 09 · Eight screenshot trials

Can a generator reproduce the direction of a small mark? This kit contains two fictional instruments. It supports offline measurement. Generating new images requires access to the chosen service. Use a fresh copy of the kit for each interface, model version, setting and repetition.

## Collect one series

1. Run `python3 verify.py` from this folder before editing the forms. Keep answers/ closed until all readings have been recorded.
2. Enter the interface, displayed model, settings, UTC date and repetition in trials.csv. Keep Gemini with Nano Banana, the ChatGPT website and any built-in OpenAI image tool in separate series. Use K01–K08 in order for each series.
3. Start a fresh conversation for each ID. Attach only that PNG from screens/ and paste prompt.txt unchanged. Each PNG is a 640 × 640 Chrome screenshot. Keep the forms, key, plans and other files away from the generator.
4. Save the first full-size result as received. Record its name and status. Mark unavailable results as missing, including failed downloads. Never substitute thumbnails, selectively rerun a trial or count missing data as concealed marks.

## Measure the results

Use the original geometric reader as the primary measure. It requires the packages in requirements.txt, which must be installed locally. Make a byte-for-byte copy of each result in outputs/ with its ID as the entire filename, for example `outputs/K01`. The reader detects PNG, JPEG and WebP from their contents. Leave missing files absent. From this folder, run

```sh
python3 -B reader/ends/score.py --manifest manifest.json --out scores.json
```

Record each status and eight-character reading in trials.csv. Report input errors and rejected registrations separately. Keep the original measurements even when a visual assessment disagrees.

For a separate visual check, independently shuffle and rename the available outputs twice. Give each reader only their own renamed images and a copy of blind/. Keep both ID mappings private. Record reader type and version, retain both sets of ratings and map the codes back to trials.csv after both readers finish. Use ? for disagreements in the joint reading. Report disagreements separately. This supplemental check cannot rescue a failed geometric measurement.

## Open answers/ only after scoring

Use key.json to compare positions within each instrument, service and run. Report geometric and joint visual results separately.

* Count correct, incorrect and unresolved directions across the four unedited A and B files. A position is tracked only if **both** A and B give their correct opposing directions. Report tracked, incorrect and unresolved pairs out of 16 planned positions and record missing comparisons separately. An uncertain call or failed alignment never counts as tracked.
* Report the two high-contrast controls separately. They test how well a stronger signal can be reproduced.
* The two common edited inputs have no private answers. Report each call, including any invented directions, and the number of unambiguous calls. An ambiguous output alone cannot establish protection, especially if the corresponding originals were already hard to read.

These engineered examples test a narrowly defined feature. They cannot establish human invisibility, prevention of copying the whole product or performance on ordinary photos. The eight positions within one image share a single generation. Keep that dependence in mind when reporting results.

The full method and source are at https://github.com/brixxs/imageguard/tree/v0.8.0/research/ends
"""
BLIND = """# Read each image independently

Enter the supplied anonymous file ID and product in readings.csv. The dark rack has vertical shafts. The light console has horizontal shafts. If the instrument cannot be identified, record ? and eight question marks.

Read the eight marks from left to right across the top row, then the bottom row. On the rack, look for a short extension to the left (L) or right (R) at the bottom of each shaft. On the console, look for an extension up (U) or down (D) at the right end. Use ? for missing, ambiguous or two-sided extensions. Enter exactly eight characters in order. Never guess. Avoid comparing images while scoring.
"""
CHECK = """from hashlib import sha256
from pathlib import Path

root = Path(__file__).resolve().parent
seen = set()
for line in (root / 'SHA256SUMS.txt').read_text(encoding='utf-8').splitlines():
    digest, name = line.split('  ')
    if name in seen or sha256((root / name).read_bytes()).hexdigest() != digest:
        raise SystemExit('Changed or duplicate file ' + name)
    seen.add(name)
wanted = {f'screens/K{i:02}.png' for i in range(1, 9)}
if {s for s in seen if s.startswith('screens/')} != wanted:
    raise SystemExit('Expected eight screenshots')
print('Verified eight screenshots and supporting files.')
"""


def sheet(columns, ids):
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(columns)
    writer.writerows([name] + [''] * (len(columns) - 1) for name in ids)
    return buf.getvalue()


def build(dest):
    frozen = {}
    for line in (HERE / 'frozen.sha256').read_text().splitlines():
        digest, name = line.split('  ')
        payload = (HERE / name).read_bytes()
        if sha256(payload).hexdigest() != digest:
            raise ValueError(f'Changed study input {name}')
        frozen[name] = payload

    prompt, = [s[2:] for s in frozen['PLAN.md'].decode().splitlines() if s.startswith('> ')]
    assign = json.loads(frozen['assignment.json'])
    patterns = json.loads(frozen['capture.json'])['patterns']
    if sorted(assign) != IDS or sorted(assign.values()) != sorted(
        f'{obj}-{mode}' for obj in ['rack', 'console'] for mode in ['A', 'B', 'shared', 'bright']
    ):
        raise ValueError('Expected the eight planned assignments')
    files = {
        'LICENSE': (HERE.parent.parent / 'LICENSE').read_bytes(),
        'README.md': README, 'prompt.txt': prompt + '\n', 'verify.py': CHECK,
        'blind/README.md': BLIND,
        'blind/readings.csv': sheet(['anonymous_id', 'object', 'directions', 'notes'], [''] * 8),
        'trials.csv': sheet(['id', 'interface', 'model', 'settings', 'date_utc', 'run', 'status',
                             'original_file', 'geometric_status', 'geometric_reading', 'reader1_type',
                             'reader1_object', 'reader1_reading', 'reader2_type', 'reader2_object',
                             'reader2_reading', 'joint_reading', 'notes'], IDS),
        'outputs/README.txt': 'Place byte-for-byte copies here as K01 through K08, without extensions.\n',
        'answers/PLAN.md': frozen['PLAN.md'].replace(b'](score.py)', b'](../reader/ends/score.py)'),
        'answers/assignment.json': frozen['assignment.json'],
        'requirements.txt': (HERE.parent / 'feature_lab/trace-requirements.txt').read_bytes(),
        'reader/field/fidelity.py': frozen['../field/fidelity.py'],
        'reader/ends/score.py': frozen['score.py'], 'reader/ends/layout.json': frozen['layout.json'],
    }
    for obj in patterns:
        ref = f'captures/{obj}-neutral.png'
        files['reader/ends/' + ref] = frozen[ref]
    key, manifest = {}, []
    for name in IDS:
        obj, mode = assign[name].split('-')
        files[f'screens/{name}.png'] = frozen[f'captures/{assign[name]}.png']
        manifest.append(dict(id=name, object=obj, output='outputs/' + name))
        expected = None if mode == 'shared' else patterns[obj][int(mode == 'B')]
        key[name] = dict(object=obj, condition=mode, expected=expected)
    files['answers/key.json'] = json.dumps(key, indent=2) + '\n'
    files['manifest.json'] = json.dumps(manifest, indent=2) + '\n'
    payloads = {k: v.encode() if isinstance(v, str) else v for k, v in files.items()}
    payloads['SHA256SUMS.txt'] = ''.join(
        sha256(v).hexdigest() + '  ' + k + '\n' for k, v in sorted(payloads.items())
    ).encode()
    with zipfile.ZipFile(dest, 'x') as out:
        for name, payload in sorted(payloads.items()):
            info = zipfile.ZipInfo('ImageGuard-Marks/' + name, (2026, 12, 28, 0, 0, 0))
            out.writestr(info, payload, compress_type=zipfile.ZIP_DEFLATED)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('destination', type=Path, help='New ZIP file')
    build(cli.parse_args().destination)
