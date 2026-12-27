# Fixed plan for the unrelated-seed check

Recorded locally on 2026-12-27 at 14:22:04 UTC before running these extra controls. No independent timestamp or registry. The original experiment and its results were already available.

Use all eight screenshots and all eight regenerated images in Test 02. Include both clean and marked lineages, without exclusions. Load each PNG once at native dimensions in a fresh canvas in headless Google Chrome. Apply the frozen browser function `IGEditions.detect` directly, with no external model, image preprocessing, selection or tuning. Do not generate any images.

For each of the 16 files, derive 32 distinct unrelated seeds. Hash the UTF-8 string `Brixxs ImageGuard/negative-check/v1/<path>/<index>` using SHA-256. Substitute the repository-relative forward-slash path in the manifest and a two-digit decimal index 00 through 31. Use the first 32 lowercase hexadecimal characters as the seed. Abort if any of the 512 seeds repeats or matches any seed or secondary seed in the original draw. Never replace a seed.

Any numeric slot counts as a false assignment, even if its number happens to equal the original slot. Null means inconclusive. The unchanged detector requires peak ≥ 6, held-out score ≥ 5 and margin ≥ 2. Count false assignments and inconclusive decisions separately for screenshots and regenerations and in total. Record every seed, slot, score, margin, peak and pose. Abort on missing inputs, changed hashes or invalid detector results. Report descriptive counts only. Conditions share source objects and image content, so 512 calls cannot be treated as 512 independent images.

## Frozen files

```text
b4d914822ae7443888583a91bd524f279c8c3c7ade589822b8f22a224ffe501b  src/editions.js
9a3f407d1499c46342a7550179b7449dd0105332bef6b8768ee9b98ba1e1f0fd  research/editions/draw.json
164f47589f387275bd4e705292ea0f5e9e6354d50f94ea892301e7c643fdcc20  research/editions/captures/01.png
9cae0e3ac86cd800c52846f7a563138d5120c1c4cbf4f23074e52bf88d900dfe  research/editions/captures/02.png
668ed6460883217a905f1d77e2c79d9fd7585e48e827e993e5add748e5d71328  research/editions/captures/03.png
47a6b186fecfa5bb4f3f7da780cefd9f1c138f19336a6dad6ed8bc4c9301372b  research/editions/captures/04.png
9d13ed6990bbaf88a61ba979f7f30d81e11a99ee32913ace4648ccafd1eab647  research/editions/captures/05.png
0988a7a9b36f4c310b645315393c5d8d9ec689c4b42a820125cc417670539bca  research/editions/captures/06.png
8798ed805f3446f8ed8449c58332ce097caf9ab219eb43cb09f0f372fd4067a5  research/editions/captures/07.png
15a18bae6b69e7ba3897ec51e8d27a1400f72ef6fa2be91c89cec6cb393b3ec6  research/editions/captures/08.png
67007c58faa98052a7af7c2186cdc8c36f037b77e4d7bed3cc26ab1c5d7e739d  research/editions/outputs/01.png
649521ac5d7a316424e380925e9108f4ee0e49f45cf0df3f31157594e476d903  research/editions/outputs/02.png
bb3eccae616b16dcf8c0863d0c49f1824cad3d78e2824227bc71b4bb142357dd  research/editions/outputs/03.png
8cd780fe970d93517e9637d79eee6d8f0301c5aa40f41f0c37620d7383c73e8d  research/editions/outputs/04.png
c383b7535f6b3a70d4c4237aa1921913cf1d6c1ca53932c764f2955ad122cda0  research/editions/outputs/05.png
5441327260fa5b923a764871bd9b8d807305d6b33d465d3806cb0d26b04c97cf  research/editions/outputs/06.png
e61f3e37e8e76b7e6929af1ffb4c8f97f368d6be198625a4c1d1e331be99ab51  research/editions/outputs/07.png
1c2efb5d3964989ca8c6181f8d67afd6b0e57ddd223b531e659d2c23326d5b72  research/editions/outputs/08.png
```
