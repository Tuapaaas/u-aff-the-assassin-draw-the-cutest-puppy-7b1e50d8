# Draw the Cutest Puppy

[![make.fun · u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![rank](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/Tuapaaas/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/rank.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![reward](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/Tuapaaas/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/reward.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)

A program that draws one cute puppy image entirely with code — no photo,
no copied artwork, no network. It renders a big cream-and-golden puppy face
with floppy ears, huge glossy eyes, a dusty-rose bow, blush cheeks and little
front paws, on a soft peach background with bokeh and floating hearts.

## Run

```sh
node --experimental-strip-types main.ts
```

Writes `/output/entry.png` in the sandbox (or `./entry.png` when run locally).
Node 22, standard library only, no dependencies. Runs in about 5 seconds.

## How it draws

`main.ts` contains a small signed-distance-field rasterizer written from
scratch (circles, ellipses, rotated ellipses, capsules, rounded boxes,
hearts) with analytic antialiasing, plus a hand-rolled PNG encoder built on
`node:zlib`. Every pixel of the puppy — ears, eyes, nose, bow, paws — is
computed from shapes in code.
