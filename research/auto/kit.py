"""Create a standalone set of 16 neutral inputs, logs and scoring materials."""
from pathlib import Path
import csv
import hashlib
import io
import json
import sys
import zipfile

HERE = Path(__file__).resolve().parent
INSTRUCTIONS = """# ImageGuard 0.7 · Screenshot replication

Use fictional products only. Keep the 12 planned A images separate from the four exploratory B images. Each file in screens/ is a single 640 x 640 browser screenshot. No prompts or labels appear on the images.

1. Extract the archive in a fresh directory per service and repetition. Keep the recording sheet and scoring/ folder away from the image generator. Run python3 verify.py locally to check the screenshot files.
2. In ascending ID order, open a fresh conversation and attach only the corresponding PNG from screens/. Paste the unchanged prompt.txt in that conversation. Record the displayed provider, model option, settings, date, run number and any failure in trials.csv.
3. Save the first full-size result and preserve its bytes. Keep missing outputs missing. Never count failures as lost details. Do not retry selectively. Record any later repeat as a separate series.
4. For each of two readers, independently shuffle and rename the outputs with unrelated names. Give the reader only those renamed files, scoring/refs/ and scoring/criteria.json. Keep the ID key private until both have finished. Record product recognition and four ratings in order, 1 for clearly present, 0 for wrong or missing, ? for uncertain. Do not reveal labels or compare paired outputs while scoring.
5. Map the readers' codes back to the original IDs in trials.csv. Inspect scoring/key.json only after the readings are recorded. The follow-up is exploratory. The primary rule is in scoring/PLAN.md. Keep separate services, versions and runs separate. Report failures and disagreements.

Full protocol, source and example analysis are at https://github.com/brixxs/imageguard/tree/main/research/auto
"""
CHECK = """from pathlib import Path
from hashlib import sha256
root = Path(__file__).resolve().parent
lines = (root / 'SHA256SUMS.txt').read_text().splitlines()
if len(lines) != 16:
    raise SystemExit('Expected 16 screenshots')
for line in lines:
    digest, name = line.split('  ')
    if sha256((root / name).read_bytes()).hexdigest() != digest:
        raise SystemExit('Changed screenshot ' + name)
print('Verified all 16 screenshots.')
"""


def build(dest):
    manifest = json.loads((HERE / 'manifest.json').read_text())
    plan = (HERE / 'PLAN.md').read_text()
    prompt, = [l[2:] for l in plan.splitlines() if l.startswith('> ')]
    files = {'README.md': INSTRUCTIONS, 'prompt.txt': prompt+'\n',
             'verify.py': CHECK, 'scoring/PLAN.md': plan,
             'scoring/criteria.json': (HERE.parent/'contour/targets.json').read_bytes(),
             'LICENSE': (HERE.parent.parent / 'LICENSE').read_bytes()}
    hashes, key = [], {}
    log = io.StringIO()
    writer = csv.writer(log)
    writer.writerow(['id','service','model','settings','date_utc','run','status','output',
                     'reader1_object','reader1_features','reader2_object','reader2_features','notes'])
    for row in manifest:
        name = 'screens/'+row['id']+'.png'
        payload = (HERE / row['capture']).read_bytes()
        digest = hashlib.sha256(payload).hexdigest()
        if digest != row['inputSHA'] or name in files:
            raise ValueError(name)
        hashes.append(digest+'  '+name)
        files[name] = payload
        if row['mode'] == 'clean':
            files['scoring/refs/'+row['object']+'.png'] = payload
        key[row['id']] = row['object']+'-'+row['mode']
        writer.writerow([row['id']]+['']*12)
    files['trials.csv'] = log.getvalue()
    files['scoring/key.json'] = json.dumps(key, indent=2)+'\n'
    files['SHA256SUMS.txt'] = '\n'.join(hashes)+'\n'
    with zipfile.ZipFile(dest, 'x') as out:
        for name, payload in sorted(files.items()):
            info = zipfile.ZipInfo('ImageGuard-Contours/'+name, (2026,12,28,0,0,0))
            out.writestr(info, payload, compress_type=zipfile.ZIP_DEFLATED)


if __name__ == '__main__':
    build(sys.argv[1])
