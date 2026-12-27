# Try another image generator

This [screenshot kit](https://github.com/brixxs/imageguard/releases/download/v0.6.0/Brixxs-ImageGuard-Screenshot-Kit.zip) contains 14 neutral PNGs, a fixed prompt, a recording sheet and a local geometric reader. You choose the service. No upload or model call is automated. The kit contains a fictional control panel, no private designs and no provider results.

1. Extract the entire folder. Run `python3 run.py` from that folder to verify all screenshots using the Python standard library.
2. Use a fresh copy of the kit for each model and repetition. For each file in `screens/`, open a fresh conversation, attach only that file and paste the text in `prompt.txt`. Avoid giving clues about the dials. Use the same settings throughout.
3. Save the first full-size result to `results/` with the same ID and its true extension, such as `T01.jpg`. Keep the original bytes. Record the model label, date and status in `trials.csv`. Leave refusals and unavailable outputs missing. Never count them as a loss.
4. For the eight T images, run the commands below with Python 3.11 or newer and compatible wheels. Use a new report filename on each run.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python run.py --score report.json
```

A position tracks the source only when both generated directions are correct after the mark flips. Read the pairs separately for large and fine marks. Compare the same locations on clean and medium in the report. An uncertain reading, a registration failure or an incomplete pair never demonstrates protection. Use two blinded readers before making a claim, keep absent outputs visible and test new objects. One instrument cannot establish general effectiveness.

**The six S images are separate.** They include two different low-contrast pairs and a common preview per size. The high-contrast reader is unsuitable for these. Ask two readers separately to inspect the generated photos in shuffled order without access to the key. For each dial from top left in row order, use L or R for a clear foot extending from the bottom of the line, and ? otherwise. Record disagreements as ?. Check the two controls before interpreting any shared preview. Never score the shared image as if there were one secret correct answer in it.

[Study protocol](https://github.com/brixxs/imageguard/blob/main/research/twins/PLAN.md) · [Automatic reader limitations](https://github.com/brixxs/imageguard/blob/main/research/twins/METRIC.md) · [Faint engraving study](https://github.com/brixxs/imageguard/blob/main/research/shared/MODEL.md) · [Report a replication](https://github.com/brixxs/imageguard/issues/new/choose)
