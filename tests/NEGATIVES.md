# Unrelated seeds in the browser detector

**No unrelated seed produced an accepted slot in 512 checks on 16 files.** These files come from four synthetic objects in [Test 02](../research/editions/README.md).

| Existing input | Files | Seeds per file | False assignments | Inconclusive |
|---|---:|---:|---:|---:|
| Chrome screenshots | 8 | 32 | 0 | 256 |
| Regenerated images | 8 | 32 | 0 | 256 |
| Total | 16 | 32 | 0 | 512 |

We recorded the [local plan](negatives.plan.md) before this additional check, after seeing the original study. Each file received 32 distinct public test seeds derived from its path and a sequence number. None matched any seed from the original draw. We included all 16 files and ran the unchanged [browser detector](../src/editions.js) at native input dimensions, with no new generation or model calls.

Any returned slot counted as a false assignment. The largest initial search peak across all checks was 5.2112, below the required 6. The detector also requires a score of at least 5 on held-out blocks and a margin of at least 2.

These are repeated checks on the same images. Clean and marked versions share the same four source objects, and the regenerated images derive from the screenshots. This run cannot estimate a population false-positive rate or establish that a positive match proves ownership.

## Reproduce

With Node, Playwright and Google Chrome installed, run the following command from the repository root. Choose a new JSON filename. The recorded run used Chrome 159.0.8154.113 and Playwright 1.62.1.

```sh
node tests/negatives.cjs new-run.json
```

[Run script](negatives.cjs) · [Complete decisions, seeds, scores and checksums](negatives.results.json)
