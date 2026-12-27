# When an image generator sees a faint engraving

[**Compare all six photos and magnify a dial**](https://brixxs.github.io/imageguard/research/shared/?size=fine&knob=2&zoom=mark) · [Try your own pair](https://brixxs.github.io/imageguard/shared/) · [Study plan](MODEL-PLAN.md)

The overall instrument remained recognizable in **all six photos**. In the two generations from the shared preview, neither AI reader could assign a unique direction to any of the eight pointers. One of the four unmodified control images produced the same result. The preview by itself cannot tell an observer which private version was chosen. The control demonstrates why a missing mark in one generated photo is weak evidence of a protective effect.

## What was sent

This is a separate exploratory follow-up to [the high-contrast study](../twins/REPORT.md). The faint inputs simulate engravings. We reduced the contrast of just the differing feet before testing the public preview algorithm. Doing this to the high-contrast input would cost far more than the allowed 12 levels. See the [actual change limits](README.md#what-passed-and-what-failed).

We sent the six 640 px Chrome screenshots individually to the built-in OpenAI image generator with the [same photo prompt](../twins/PLAN.md). One call per file. No mention of a direction test, no editing of outputs, no replacement calls. Each returned a 1254 px square PNG. These are separate tool calls. The ChatGPT website and Nano Banana were not tested on this subset.

## What two blinded AI readers saw

Read from the top left across each row. L and R describe the foot at the bottom of a pointer. A question mark means no unambiguous single direction. Two new readers from the same model family received separate random orders, without knowing the source, treatment or expected sequence. Their decisions agreed at all positions, including unknowns. Agreement cannot establish that they were right.

| Input screenshot | Photo | Expected | Reader consensus | Interpretation |
|---|---|---|---|---|
| [Fine A](fine-A-640.png) | [S06](outputs/S06.png) | `LRRLLRLR` | `LRRLLRLR` | Eight correct |
| [Fine B](fine-B-640.png) | [S01](outputs/S01.png) | `RLLRRLRL` | `RRRRR?RR` | Four correct, three wrong, one ambiguous |
| [Fine shared](fine-shared-640.png) | [S04](outputs/S04.png) | No private label | `????????` | Straight lines, no clear feet |
| [Large A](large-A-640.png) | [S03](outputs/S03.png) | `LRRLLRLR` | `????????` | Rounded lines, no clear feet |
| [Large B](large-B-640.png) | [S05](outputs/S05.png) | `RLLRRLRL` | `RLLRRLRL` | Eight correct |
| [Large shared](large-shared-640.png) | [S02](outputs/S02.png) | No private label | `????????` | Rounded lines, no clear feet |

The fine controls tracked the source at dials 1, 4, 5 and 7. At 2, 3 and 8 both controls were read as R even though the direction changed. At dial 6 in S01 the readers reported a left foot with a very faint extension to the right. All eight positions in the large control comparison remain unresolved because S03 lacks a readable direction.

The shared file has no unique correct answer. There is only one output for each shared file. Duplicating it and treating the duplicates as independent A and B generations would create a spurious sample. We count **no confirmed losses** based solely on uncertainty.

## What developers can rely on

The [256-pattern check](FAMILY.md) establishes an exact property of the public pixels for this constructed family. That finding survives regardless of how well a generator copies those pixels. It requires the very same public file and context across choices. A human or an image generator may still guess, copy the visible object, or notice the edit. The color difference cap has no validated human detection threshold.

This is one instrument, two mark sizes and one draw per file. A useful next test would vary the engraving contrast on several independently designed objects, run repeated controls and ask separate observers to read the private marks and distinguish original from preview under fixed viewing conditions.

## Audit

[All decisions, assignments and SHA-256 values](model.json) · [Local plan digests](model-plan.sha256) · [Display coordinates](centers.json)

```sh
node research/shared/model.cjs --check
out=$(mktemp -d)
.venv/bin/python -B research/shared/centers.py > "$out/centers.json"
cmp "$out/centers.json" research/shared/centers.json
```

The Python step uses the [Study 07 panel and rim registration](../twins/METRIC.md) solely to place magnifiers. We did not apply its high-contrast direction thresholds to these faint marks. The reading task used complete generated photos.
