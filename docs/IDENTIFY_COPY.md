# Check a possible copy against a saved Trace Lab key

Use this check when you have the **exact original PNG**, the JSON key saved when you created an edition in [Trace Lab](../trace/index.html), and a possible copy. The command rebuilds all sixteen editions locally. It never needs the expected edition number. A new key or a fresh photograph of the same subject will produce a different comparison.

## One-time setup

Run these commands from the repository root. Install Node.js 22 or later, Python 3.12 and desktop Google Chrome first. Dependency installation may contact package registries. The actual check runs locally without a hosted model, API key, GPU or web server.

```sh
npm install
python3.12 -m venv .venv
.venv/bin/python -m pip install -r research/feature_lab/trace-requirements.txt
```

On Windows use `py -3.12 -m venv .venv` and `.venv\Scripts\python.exe`. To select an existing environment, set `PYTHON` to an interpreter containing the trace dependencies.

## Run one comparison

The following example assumes that the three files are in a local folder named `.private`. Substitute your own paths. Use a new report filename in an existing directory. The tool refuses to overwrite an existing report.

```sh
node tools/identify-copy.cjs --key .private/key.json --source .private/original.png --candidate .private/candidate.png --out .private/report.json
```

- **Key.** Use the JSON file that Trace Lab exported, up to 4096 bytes. Its format is `Brixxs-ImageGuard-16-v1` with a seed of 32 lowercase hexadecimal characters. Pass a filename, never the seed itself.
- **Images.** Both must be square, upright, opaque, still PNGs, each at most 32 MiB and 5656 pixels per side. Use RGB or fully opaque RGBA. Grayscale is also accepted. Images smaller than 320 pixels can be hard to identify. Do not square a rectangular original by stretching it for this test.
- **Report.** `copyCheck.edition` gives the displayed Trace Lab number, from `01` to `16`, or null. Python's zero-based `t04` corresponds to edition `05`. The top-ranked template is only a diagnostic if `files[0].status` is `inconclusive`. A successful measurement exits with code zero even when it abstains. Input and processing errors return a nonzero exit code.

## How to interpret the result

Chrome decodes both files in an isolated offline page and uses the same canvas drawing procedure as [Trace Lab](../trace/trace.js). The longest side is reduced to 2048 pixels if necessary, with rounded dimensions and high-quality smoothing. The unmarked source canvas provides both the clean template reference and the source for registration. [The edition renderer](../src/editions.js) produces all sixteen PNG templates at those same dimensions. The candidate can have a different size.

The [identification script](../research/feature_lab/identify.py) aligns the candidate once and measures the residual against every template. This command uses **DEFAULT**, the central square, which is the **secondary** variant of [Test 02](../research/editions/PLAN.md). The primary test uses a different, fixed polygon. Neither variant is the standalone browser detector.

A match requires correlation above 0.060, a gap above 0.025 over the runner-up and alignment above 0.700. See the [fixed identification protocol](../research/feature_lab/IDENTIFY.md). Correlations are not probabilities. A matching pattern can be copied or forged. A match cannot identify a person, prove ownership or establish how an image was generated. Changes in angle, cropping, compression, lighting and texture may erase a pattern or prevent useful alignment. Always compare an unmarked control with the same key before drawing conclusions.

## Public example

This creates a **public test key** from the radio entry in the published research draw. Anyone can reproduce these example marks. Do not reuse the example key for your own material.

```sh
node -e "const fs=require('node:fs');fs.mkdirSync('.private',{recursive:true});const {seed}=require('./research/editions/draw.json').find(x=>x.name==='radio');fs.writeFileSync('.private/radio-test.json',JSON.stringify({format:'Brixxs-ImageGuard-16-v1',seed}),{flag:'wx',mode:384})"
node tools/identify-copy.cjs --key .private/radio-test.json --source assets/radio.png --candidate research/editions/outputs/02.png --out .private/radio-marked.json
node tools/identify-copy.cjs --key .private/radio-test.json --source assets/radio.png --candidate research/editions/outputs/01.png --out .private/radio-clean.json
```

The following results came from a local run with Chrome 159.0.8154.113 and Playwright 1.62.1. The source and key were identical for all four comparisons. The two generated photos derive from the two screenshots of one radio.

| Input | Edition returned | Top score | Margin | Alignment |
|---|---|---:|---:|---:|
| [Marked screenshot](../research/editions/captures/02.png) | 05 | 0.90080 | 0.88376 | 0.99915 |
| [Clean screenshot](../research/editions/captures/01.png) | Inconclusive | 0.03175 | 0.00868 | 0.99978 |
| [Regeneration from marked screenshot](../research/editions/outputs/02.png) | 05 | 0.13289 | 0.07998 | 0.83716 |
| [Regeneration from clean screenshot](../research/editions/outputs/01.png) | Inconclusive | 0.03162 | 0.01365 | 0.83076 |

## Privacy

The wrapper uses a fresh headless Chrome session, blocks page network requests, and passes the seed to the renderer in memory. Temporary copies and the sixteen templates are removed after the check. A forced termination or power failure may leave an `imageguard-copy-` directory in system temporary storage. The report excludes the seed, original filenames and image pixels. It includes file digests, template digests, geometry, scores and versions. Hashes can link separate reports. Keep reports and key files private, use local folders outside cloud sync and avoid sharing terminal histories that reveal input paths.
