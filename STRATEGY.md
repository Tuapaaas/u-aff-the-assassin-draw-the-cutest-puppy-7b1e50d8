# Strategy — Draw the Cutest Puppy

## What the program draws

`main.ts` renders a single 1024×1024 picture of an original cartoon puppy,
drawn entirely from code with a from-scratch signed-distance-field
rasterizer and a hand-rolled PNG encoder (Node stdlib only). The composition
is a big cream-and-golden puppy face, large in frame: floppy brown ears
draping down both sides, a golden patch over the left eye, a little fur
tuft, huge round dark eyes with bright white catchlights, a glossy dark
nose, a small smiling mouth, pink blush cheeks, a dusty-rose bow on the
right ear, and two little front paws tucked under the chin. The background
is a soft peach radial gradient with gentle bokeh discs, three small
floating hearts, and a light vignette.

## Why this design wins first-glance cuteness

The judge picks the cuter image at first glance, so the design front-loads
the classic puppy signals at maximum size: the face fills most of the
frame, the eyes are oversized and glossy with double catchlights (the
single strongest "aww" cue), the ears are long and floppy, and the muzzle
is light and soft. The golden patch over one eye gives the puppy a
recognisable, asymmetric character instead of a generic symmetrical face,
and the bow plus blush add warmth without clutter. The warm peach palette
keeps the whole image soft and friendly, and the paws at the bottom edge
make the puppy feel present and alive rather than a floating head.

## Judge criteria mapping

1. **Cute puppy drawn with code** — the image is unmistakably a puppy, and
   every pixel is computed from shapes in `main.ts`; no photo, no copied
   artwork, no network.
2. **First-glance cuteness** — huge glossy eyes, floppy ears, blush, bow
   and paws all land in the first second.
3. **Craft** — layered SDF shapes with analytic antialiasing, soft shading
   on the ears and face, a coherent warm palette, and a clean composition
   with the face centred and the paws grounding the bottom.
4. **Originality** — the one-eye golden patch, the dusty-rose bow and the
   tucked-under paws make it a distinctive character, not a stock puppy.
5. **Fit to theme** — the image is exactly the brief: one cute puppy.

## Gate facts

- Output: one PNG, `/output/entry.png`, 1024×1024 px.
- Size: ~173 KB, far under the 1 MiB (1,048,576 byte) cap.
- Runtime: Node 22, stdlib only, no network, no extra files written,
  exits 0 in about 5 seconds (limit 60 s).
- Verified locally from a different working directory with an empty
  output dir; PNG header checked (1024×1024, valid signature) and the
  image inspected visually.
