// Draw the Cutest Puppy — make.fun bounty
// u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8
//
// A program that draws ONE cute puppy image entirely with code and writes
// it to /output/entry.png. No dependencies, no network, Node stdlib only.
// The puppy is rendered by a small signed-distance-field rasterizer written
// from scratch here, plus a hand-rolled PNG encoder (node:zlib deflate).
//
// The picture: a big cream-and-golden puppy face, large in frame, floppy
// ears, huge round eyes with bright catchlights, a tiny dark nose, blush
// cheeks, little front paws peeking at the bottom edge, and a dusty-rose
// bow — on a soft peach background with gentle bokeh and a vignette.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------------------
// Colour helpers
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

function hex(hexStr: string): RGB {
  const n = parseInt(hexStr.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Pixel buffer + painter
// ---------------------------------------------------------------------------

const img = new Float32Array(W * H * 3);

function put(x: number, y: number, c: RGB): void {
  const i = (y * W + x) * 3;
  img[i] = c[0];
  img[i + 1] = c[1];
  img[i + 2] = c[2];
}

function get(x: number, y: number): RGB {
  const i = (y * W + x) * 3;
  return [img[i], img[i + 1], img[i + 2]];
}

// Paint a shape described by a signed distance function. d < 0 is inside.
// `alpha` scales the coverage; edges get ~1.5 px of analytic antialiasing.
function paint(sdf: (x: number, y: number) => number, color: RGB, alpha = 1): void {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = sdf(x + 0.5, y + 0.5);
      if (d > 2) continue;
      const cover = smoothstep(1.5, -1.5, d) * alpha;
      if (cover <= 0) continue;
      const i = (y * W + x) * 3;
      img[i] += (color[0] - img[i]) * cover;
      img[i + 1] += (color[1] - img[i + 1]) * cover;
      img[i + 2] += (color[2] - img[i + 2]) * cover;
    }
  }
}

// Paint a soft radial glow / bokeh disc: full strength at the centre,
// fading smoothly to zero at radius r.
function glow(cx: number, cy: number, r: number, color: RGB, alpha: number): void {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.sqrt(dx * dx + dy * dy) / r;
      if (d >= 1) continue;
      const fall = (1 - d * d) * (1 - d * d);
      const cover = fall * alpha;
      const i = (y * W + x) * 3;
      img[i] += (color[0] - img[i]) * cover;
      img[i + 1] += (color[1] - img[i + 1]) * cover;
      img[i + 2] += (color[2] - img[i + 2]) * cover;
    }
  }
}

// ---------------------------------------------------------------------------
// Signed distance functions (2D)
// ---------------------------------------------------------------------------

function sdCircle(cx: number, cy: number, r: number): (x: number, y: number) => number {
  return (x, y) => Math.hypot(x - cx, y - cy) - r;
}

function sdEllipse(cx: number, cy: number, rx: number, ry: number): (x: number, y: number) => number {
  // Inigo Quilez's approximate ellipse SDF.
  return (x, y) => {
    const px = Math.abs(x - cx);
    const py = Math.abs(y - cy);
    const ax = px / rx;
    const ay = py / ry;
    const k = Math.hypot(ax, ay);
    const qx = px / (rx * rx);
    const qy = py / (ry * ry);
    const m = Math.hypot(qx, qy);
    return (k * (k - 1)) / m;
  };
}

function sdRotEllipse(
  cx: number, cy: number, rx: number, ry: number, angleDeg: number,
): (x: number, y: number) => number {
  const a = (angleDeg * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    // Rotate the point back into the ellipse's local frame.
    const lx = dx * ca + dy * sa;
    const ly = -dx * sa + dy * ca;
    const ax = Math.abs(lx) / rx;
    const ay = Math.abs(ly) / ry;
    const k = Math.hypot(ax, ay);
    const qx = Math.abs(lx) / (rx * rx);
    const qy = Math.abs(ly) / (ry * ry);
    const m = Math.hypot(qx, qy);
    return (k * (k - 1)) / m;
  };
}

function sdCapsule(
  x1: number, y1: number, x2: number, y2: number, r: number,
): (x: number, y: number) => number {
  return (x, y) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((x - x1) * dx + (y - y1) * dy) / len2;
    t = clamp01(t);
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    return Math.hypot(x - px, y - py) - r;
  };
}

function sdRoundBox(
  cx: number, cy: number, hw: number, hh: number, r: number,
): (x: number, y: number) => number {
  return (x, y) => {
    const qx = Math.abs(x - cx) - (hw - r);
    const qy = Math.abs(y - cy) - (hh - r);
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
  };
}

// Union of two SDFs.
function union(
  a: (x: number, y: number) => number,
  b: (x: number, y: number) => number,
): (x: number, y: number) => number {
  return (x, y) => Math.min(a(x, y), b(x, y));
}

// Heart shape: two circles plus a 45-degree rotated square, unioned.
function sdHeart(cx: number, cy: number, s: number): (x: number, y: number) => number {
  const left = sdCircle(cx - 0.32 * s, cy - 0.28 * s, 0.36 * s);
  const right = sdCircle(cx + 0.32 * s, cy - 0.28 * s, 0.36 * s);
  const a = Math.PI / 4;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const box = (x: number, y: number): number => {
    const dx = x - cx;
    const dy = y - (cy - 0.1 * s);
    const lx = dx * ca + dy * sa;
    const ly = -dx * sa + dy * ca;
    const qx = Math.abs(lx) - (0.52 * s - 0.12 * s);
    const qy = Math.abs(ly) - (0.52 * s - 0.12 * s);
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - 0.12 * s;
  };
  return union(union(left, right), box);
}

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------

const BG_TOP = hex("#ffe9d2");
const BG_BOTTOM = hex("#ffd3b8");
const BOKEH = hex("#fff6e8");
const CREAM = hex("#f8e7c6");
const CREAM_DARK = hex("#f0d3a0");
const GOLD = hex("#e9b96e");
const GOLD_DARK = hex("#d99e4e");
const EAR = hex("#c98a4b");
const EAR_INNER = hex("#a96f38");
const MUZZLE = hex("#fff4de");
const DARK = hex("#33241c");
const NOSE = hex("#2b1a14");
const BLUSH = hex("#f6a49b");
const BOW = hex("#d97b7b");
const BOW_DARK = hex("#c25f5f");
const WHITE = hex("#ffffff");

// ---------------------------------------------------------------------------
// 1. Background: warm peach radial gradient + soft bokeh + vignette
// ---------------------------------------------------------------------------

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = (x - 512) / 512;
    const dy = (y - 430) / 560;
    const r = Math.sqrt(dx * dx + dy * dy);
    const t = smoothstep(0.1, 1.15, r);
    put(x, y, mix(BG_TOP, BG_BOTTOM, t));
  }
}

// Soft bokeh discs, brighter than the background, very gentle.
glow(150, 150, 90, BOKEH, 0.5);
glow(880, 120, 70, BOKEH, 0.45);
glow(905, 880, 110, BOKEH, 0.4);
glow(110, 850, 80, BOKEH, 0.4);
glow(760, 70, 46, BOKEH, 0.35);
glow(300, 930, 60, BOKEH, 0.3);

// ---------------------------------------------------------------------------
// 2. Soft ground shadow behind the puppy
// ---------------------------------------------------------------------------

glow(512, 905, 330, hex("#e8a87c"), 0.35);

// ---------------------------------------------------------------------------
// 3. Floppy ears (drawn first so the head overlaps their tops)
// ---------------------------------------------------------------------------

// Left ear: long, floppy, draping down the side of the head.
paint(sdRotEllipse(232, 545, 92, 215, 24), EAR);
paint(sdRotEllipse(232, 545, 92, 215, 24), GOLD_DARK, 0.18);
paint(sdRotEllipse(258, 560, 52, 150, 24), EAR_INNER, 0.55);
// Right ear, mirrored.
paint(sdRotEllipse(792, 545, 92, 215, -24), EAR);
paint(sdRotEllipse(792, 545, 92, 215, -24), GOLD_DARK, 0.18);
paint(sdRotEllipse(766, 560, 52, 150, -24), EAR_INNER, 0.55);

// ---------------------------------------------------------------------------
// 4. Head — big cream face, large in frame
// ---------------------------------------------------------------------------

paint(sdEllipse(512, 520, 322, 292), CREAM);
// Gentle shading along the lower edge of the face.
paint(sdEllipse(512, 640, 300, 190), CREAM_DARK, 0.16);

// Golden patch over the left eye and forehead — the puppy's signature spot.
paint(sdEllipse(382, 362, 132, 96), GOLD);
paint(sdEllipse(382, 362, 132, 96), GOLD_DARK, 0.12);

// Little fur tuft on top of the head: short, angled, tucked into the fur.
paint(sdCapsule(478, 238, 452, 196, 12), GOLD);
paint(sdCapsule(512, 232, 512, 188, 12), GOLD);
paint(sdCapsule(546, 238, 572, 196, 12), GOLD);

// ---------------------------------------------------------------------------
// 5. Muzzle — lighter cream patch low on the face
// ---------------------------------------------------------------------------

paint(sdEllipse(512, 648, 178, 112), MUZZLE);
paint(sdEllipse(512, 648, 178, 112), CREAM_DARK, 0.08);

// ---------------------------------------------------------------------------
// 6. Eyes — huge, round, dark, with bright catchlights
// ---------------------------------------------------------------------------

const EYE_Y = 468;
const EYE_LX = 392;
const EYE_RX = 632;
const EYE_R = 62;

for (const ex of [EYE_LX, EYE_RX]) {
  // Soft shadow ring under the eye for depth.
  paint(sdCircle(ex, EYE_Y + 4, EYE_R + 7), hex("#e0b57e"), 0.5);
  // The eye itself.
  paint(sdCircle(ex, EYE_Y, EYE_R), DARK);
  // Brown iris glow at the top of the eye.
  paint(sdCircle(ex, EYE_Y - 12, 44), hex("#5b3a28"), 0.85);
  // Big main catchlight.
  paint(sdCircle(ex - 20, EYE_Y - 22, 17), WHITE);
  // Small secondary catchlight.
  paint(sdCircle(ex + 22, EYE_Y + 20, 8), WHITE, 0.9);
  // Upper eyelid: a thin sliver of fur overlapping the top of the eye,
  // coloured to match the fur around that eye (gold on the left).
  const lid = ex === EYE_LX ? GOLD : CREAM;
  paint(sdEllipse(ex, EYE_Y - EYE_R - 2, EYE_R + 4, 11), lid);
}

// Eyebrows: two short, soft, raised arcs of golden fur. The left one
// uses a darker gold so it still shows against the golden patch.
paint(sdCapsule(352, 386, 400, 372, 10), GOLD_DARK);
paint(sdCapsule(624, 372, 672, 386, 10), GOLD);

// Tiny eyelashes at the outer corners.
paint(sdCapsule(332, 452, 314, 436, 4), DARK);
paint(sdCapsule(692, 452, 710, 436, 4), DARK);

// ---------------------------------------------------------------------------
// 7. Nose + mouth
// ---------------------------------------------------------------------------

// Nose: a soft rounded triangle, dark and glossy.
paint(sdEllipse(512, 588, 56, 40), NOSE);
paint(sdEllipse(512, 596, 40, 26), NOSE);
paint(sdEllipse(496, 576, 14, 9), WHITE, 0.85);

// Philtrum line down from the nose, then a soft smile that curls up
// at the ends — two short segments per side for a curved mouth.
paint(sdCapsule(512, 606, 512, 634, 5), DARK);
paint(sdCapsule(512, 634, 488, 662, 5), DARK);
paint(sdCapsule(488, 662, 460, 652, 5), DARK);
paint(sdCapsule(512, 634, 536, 662, 5), DARK);
paint(sdCapsule(536, 662, 564, 652, 5), DARK);

// ---------------------------------------------------------------------------
// 8. Blush cheeks
// ---------------------------------------------------------------------------

paint(sdEllipse(322, 618, 58, 32), BLUSH, 0.55);
paint(sdEllipse(702, 618, 58, 32), BLUSH, 0.55);

// ---------------------------------------------------------------------------
// 9. Dusty-rose bow on the right ear
// ---------------------------------------------------------------------------

const BOW_X = 716;
const BOW_Y = 268;
paint(sdRotEllipse(BOW_X - 40, BOW_Y - 4, 48, 32, -28), BOW);
paint(sdRotEllipse(BOW_X + 40, BOW_Y - 4, 48, 32, 28), BOW);
paint(sdRotEllipse(BOW_X - 40, BOW_Y - 4, 48, 32, -28), BOW_DARK, 0.15);
paint(sdRotEllipse(BOW_X + 40, BOW_Y - 4, 48, 32, 28), BOW_DARK, 0.15);
paint(sdCapsule(BOW_X - 12, BOW_Y + 30, BOW_X - 36, BOW_Y + 66, 12), BOW);
paint(sdCapsule(BOW_X + 12, BOW_Y + 30, BOW_X + 36, BOW_Y + 66, 12), BOW);
paint(sdCircle(BOW_X, BOW_Y, 26), BOW_DARK);
paint(sdCircle(BOW_X, BOW_Y, 19), BOW);

// ---------------------------------------------------------------------------
// 10. Front paws peeking at the bottom edge
// ---------------------------------------------------------------------------

// Front paws tucked under the chin, overlapping the bottom of the head
// so they read as attached to the puppy instead of floating below it.
paint(sdEllipse(398, 872, 118, 74), CREAM);
paint(sdEllipse(626, 872, 118, 74), CREAM);
paint(sdEllipse(398, 872, 118, 74), CREAM_DARK, 0.12);
paint(sdEllipse(626, 872, 118, 74), CREAM_DARK, 0.12);
// Toe lines.
paint(sdCapsule(372, 842, 372, 884, 4), GOLD_DARK);
paint(sdCapsule(404, 838, 404, 886, 4), GOLD_DARK);
paint(sdCapsule(620, 838, 620, 886, 4), GOLD_DARK);
paint(sdCapsule(652, 842, 652, 884, 4), GOLD_DARK);

// ---------------------------------------------------------------------------
// 11. Floating hearts + vignette
// ---------------------------------------------------------------------------

paint(sdHeart(168, 176, 34), hex("#f2a0a0"), 0.85);
paint(sdHeart(872, 208, 24), hex("#f2a0a0"), 0.7);
paint(sdHeart(100, 700, 20), hex("#f2a0a0"), 0.55);
paint(sdHeart(150, 800, 16), hex("#f2a0a0"), 0.45);

// Gentle vignette: darken the corners just a little.
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = (x - 512) / 512;
    const dy = (y - 512) / 512;
    const r = Math.sqrt(dx * dx + dy * dy);
    const v = smoothstep(0.85, 1.35, r) * 0.14;
    if (v <= 0) continue;
    const i = (y * W + x) * 3;
    img[i] *= 1 - v;
    img[i + 1] *= 1 - v;
    img[i + 2] *= 1 - v;
  }
}

// ---------------------------------------------------------------------------
// PNG encoder (truecolour, 8-bit, zlib deflate, per-row filter choice)
// ---------------------------------------------------------------------------

function crc32(buf: Buffer): number {
  let table = (crc32 as unknown as { t?: Int32Array }).t;
  if (!table) {
    table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    (crc32 as unknown as { t?: Int32Array }).t = table;
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // Raw scanlines, one filter byte per row. Pick the filter (None / Sub /
  // Up) that minimises the sum of absolute signed byte values per row —
  // a cheap proxy for the deflate size of smooth gradients.
  const raw = Buffer.alloc(H * (1 + W * 3));
  const prev = Buffer.alloc(W * 3);
  for (let y = 0; y < H; y++) {
    const row = Buffer.alloc(W * 3);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      row[x * 3] = Math.round(clamp01(img[i]) * 255);
      row[x * 3 + 1] = Math.round(clamp01(img[i + 1]) * 255);
      row[x * 3 + 2] = Math.round(clamp01(img[i + 2]) * 255);
    }
    let bestFilter = 0;
    let bestScore = Infinity;
    for (const f of [0, 1, 2]) {
      let score = 0;
      for (let i = 0; i < row.length; i++) {
        let v: number;
        if (f === 0) v = row[i];
        else if (f === 1) v = row[i] - (i >= 3 ? row[i - 3] : 0);
        else v = row[i] - prev[i];
        const s = ((v + 128) & 255) - 128;
        score += Math.abs(s);
      }
      if (score < bestScore) {
        bestScore = score;
        bestFilter = f;
      }
    }
    const off = y * (1 + W * 3);
    raw[off] = bestFilter;
    for (let i = 0; i < row.length; i++) {
      let v: number;
      if (bestFilter === 0) v = row[i];
      else if (bestFilter === 1) v = row[i] - (i >= 3 ? row[i - 3] : 0);
      else v = row[i] - prev[i];
      raw[off + 1 + i] = v & 255;
    }
    row.copy(prev);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------------------
// Output: /output/entry.png in the sandbox; ./entry.png when testing locally
// ---------------------------------------------------------------------------

function resolveOutputPath(): string {
  if (process.env.OUTPUT_PATH) return process.env.OUTPUT_PATH;
  if (fs.existsSync("/output")) return "/output/entry.png";
  return path.join(process.cwd(), "entry.png");
}

const outPath = resolveOutputPath();
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const png = encodePNG();
fs.writeFileSync(outPath, png);
console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
