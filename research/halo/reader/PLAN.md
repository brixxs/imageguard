# Can the border identify a covered arrow?

Local protocol written before the first classifier run. This is a mechanistic test of a rectangular mask, independent of the browser's repair algorithm. There is no model service or human panel.

## Sampling and controls

- Use the four existing 1024 × 1024 synthetic product PNGs. For each, take twelve disjoint 96 × 96 crops distributed over a central 4-by-3 grid. Jitter their positions on the original 16 px lattice with NumPy PCG64 seed 10373. No resizing. The backgrounds include both surfaces and empty space.
- Put a 16 × 16 square on each background. Draw a navy arrow (10, 32, 63) on yellow (255, 205, 45), once per cardinal direction by rotation. The upright triangle widens from 2 pixels on row 0 to 16 on row 7. A four-pixel-wide stem continues to row 15. All four alternatives share the same bounding box and background.
- Top left is (32 + dx, 32 + dy) in a crop. Use phases (0,0), (0,8), (8,0), (8,8), (1,1), (15,15), (1,15), (15,1), (3,5), (5,3), (11,13), (13,11), (4,12), (12,4), (7,9), (9,7). Include straight lossless RGB and one standard Pillow baseline JPEG 4:2:0 round trip at each quality 55, 80 and 95, covering the whole crop **before** masking.
- Compare unmasked, tightly covered, covered to the 16 px grid, grid plus one pixel all around, and a 16 px margin beyond the tight box on each side. Grid coverage rounds lower coordinates down and exclusive upper coordinates up. Replace all covered pixels by the same solid gray. A rectangle stays fixed across the four alternatives. Grid alone tests whether a one-pixel fringe matters. No input metadata or filenames enter the reader.

## Decisions fixed in advance

Each test prediction is a forced choice between four class means by squared Euclidean distance. Train separately per quality and cover condition, leaving out **both** the entire test product and the exact test phase. The reader knows the glyph family, its location, cover geometry and quality. On unmasked controls it sees the RGB square. For covered images, look only at the first two rows outside each edge of the actual cover, spanning the 16 coordinates of the glyph along that edge. Subtract the average of rows five and six on the same outward normal at each position. Concatenate RGB differences. Break ties in clockwise order from up.

Primary comparison is pooled fraction correct on JPEGs after tight cover versus grid plus one. Report the other masks, lossless control, individual qualities, products, phases, mistakes and the number of quartets with byte-identical **entire** covered RGB rasters. Verify that grid plus one and unknown-phase margins retain no differences under these conditions. Retain all failures. The full-factorial test has 768 quartets per input format. The same four source images recur, so report descriptive counts only. With equal frequencies and indistinguishable alternatives a forced choice gets exactly one in four right. Accuracy at that value alone does not demonstrate equality.

Inference is restricted to this constructed motif, this codec and these transformations. Recovery means choosing a direction, not reconstructing a general photograph or testing a generative image editor.
