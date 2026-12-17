/**
 * Ancient-ruins roadside sprites: columns, arch, obelisk, rubble, guardian statue, temple,
 * ziggurat, wall, brazier, fallen column and rune monolith. Warm sunset-lit stone, carved blocks,
 * moss and vines, glowing cyan runes and layered fire. Everything is deterministic (hash2) and
 * drawn once at startup. Light comes from the upper left.
 */
import { createCanvas, fillLeafClump, fillPoly, hash2, pixelLine } from '../spriteKit';

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

const OUT_RGB: readonly [number, number, number] = [36, 26, 43];

/** Stone tones from sunlit (0) to deep shadow (6) */
export const ST = ['#f6e3b4', '#e0cb9e', '#c2ab82', '#a08c6a', '#7d6c53', '#5a4e40', '#3d3430'] as const;
const MOSS = ['#264d27', '#3f6e34', '#5f9a43', '#8cc45a'] as const;
export const GOLD = ['#7a4a14', '#c98a28', '#ffd56b', '#fff0a8'] as const;
export const CYAN = '#2cf6ff';

export function tone(t: number): string {
  return ST[Math.max(0, Math.min(6, Math.round(t)))];
}

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

export function px(ctx: Ctx, x: number, y: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, 1, 1);
}

export function disk(ctx: Ctx, cx: number, cy: number, r: number, c: string): void {
  ctx.fillStyle = c;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r + 0.5 - dy * dy)));
    ctx.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

/** Punches a hole (transparent) in what is already drawn */
export function cut(ctx: Ctx, pts: ReadonlyArray<Pt>): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  fillPoly(ctx, pts, '#000');
  ctx.restore();
}

export function clipPoly(ctx: Ctx, pts: ReadonlyArray<Pt>): void {
  ctx.save();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
}

/** Random-looking pixels of the given colours at the given density */
export function speckle(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number, cols: readonly string[], density: number): void {
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const n = hash2(x + xx, y + yy, seed);
      if (n < density) px(ctx, x + xx, y + yy, cols[Math.floor((n / density) * cols.length)]);
    }
  }
}

/** Speckle limited to a polygon */
export function speckleIn(ctx: Ctx, pts: ReadonlyArray<Pt>, x: number, y: number, w: number, h: number, seed: number, cols: readonly string[], density: number): void {
  clipPoly(ctx, pts);
  speckle(ctx, x, y, w, h, seed, cols, density);
  ctx.restore();
}

/** Fills a polygon pixel by pixel from a tone function (runs of equal tone become one rect) */
export function toneFill(ctx: Ctx, pts: ReadonlyArray<Pt>, toneAt: (x: number, y: number) => number): void {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  clipPoly(ctx, pts);
  for (let y = Math.floor(y0); y < y1; y++) {
    let runStart = Math.floor(x0);
    let runTone = Math.max(0, Math.min(6, Math.round(toneAt(runStart, y))));
    for (let x = runStart + 1; x <= x1; x++) {
      const t = x < x1 ? Math.max(0, Math.min(6, Math.round(toneAt(x, y)))) : -1;
      if (t !== runTone) {
        rect(ctx, runStart, y, x - runStart, 1, ST[runTone]);
        runStart = x;
        runTone = t;
      }
    }
  }
  ctx.restore();
}

/** Ashlar masonry: courses of dressed blocks with mortar lines, bevelled edges, grain and chips */
export function blockWall(
  ctx: Ctx, x: number, y: number, w: number, h: number, ch: number, bw: number, seed: number, tone0: number, grad = 0,
): void {
  rect(ctx, x, y, w, h, tone(tone0 + 2.6 + grad * 0.5));
  const rows = Math.ceil(h / ch);
  for (let r = 0; r < rows; r++) {
    const ry = y + r * ch;
    const rh = Math.min(ch, y + h - ry);
    let bx = x - Math.floor(hash2(r, 3, seed) * bw);
    let i = 0;
    while (bx < x + w) {
      const n = hash2(i, r, seed + 1);
      const bwi = Math.max(6, Math.round(bw * (0.75 + n * 0.5)));
      const x0 = Math.max(bx, x);
      const x1 = Math.min(bx + bwi - 1, x + w);
      if (x1 > x0 && rh > 1) {
        const t = tone0 + grad * ((x0 + x1) / 2 - x) / w + (n < 0.2 ? -0.7 : n > 0.82 ? 0.8 : 0);
        const bh = rh - 1;
        rect(ctx, x0, ry, x1 - x0, bh, tone(t));
        rect(ctx, x0, ry, x1 - x0, 1, tone(t - 1.1));
        if (bx >= x) rect(ctx, x0, ry, 1, bh, tone(t - 0.8));
        rect(ctx, x0, ry + bh - 1, x1 - x0, 1, tone(t + 0.9));
        speckle(ctx, x0, ry + 1, x1 - x0, Math.max(0, bh - 2), seed + r * 13 + i, [tone(t + 1), tone(t - 1)], 0.14);
        if (n > 0.9 && x1 - x0 > 5) rect(ctx, x1 - 2, ry, 2, 2, tone(tone0 + 2.6));
      }
      bx += bwi;
      i++;
    }
  }
}

/** A rounded moulding / torus: lit left, dark right, light top row, dark bottom row */
export function roll(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  for (let i = 0; i < w; i++) {
    const b = 0.4 + (i / Math.max(1, w - 1)) * 3.4;
    rect(ctx, x + i, y, 1, h, tone(b));
    if (h > 2) {
      px(ctx, x + i, y, tone(b - 1.2));
      px(ctx, x + i, y + h - 1, tone(b + 1.4));
    }
  }
}

/** Fluted column shaft, lit left to dark right, optionally with a broken (ragged) top */
export function shaft(
  ctx: Ctx, x: number, y0: number, y1: number, w: number, seed: number, flute: number, top?: (i: number) => number,
): void {
  for (let i = 0; i < w; i++) {
    const t = i / (w - 1);
    let b = 0.35 + t * 3.5;
    const u = i % flute;
    if (u === 0) b += 1.3;
    else if (u === 1) b += 0.5;
    else if (u === flute - 2) b -= 0.6;
    if (i >= w - 2) b += 1;
    const yt = top ? top(i) : y0;
    rect(ctx, x + i, yt, 1, y1 - yt, tone(b));
    if (hash2(i, seed, 9) < 0.28) {
      // weathering streak
      const sy = yt + Math.floor(hash2(i, seed, 2) * (y1 - yt) * 0.5);
      rect(ctx, x + i, sy, 1, 10 + Math.floor(hash2(i, seed, 4) * 24), 'rgba(60, 40, 40, 0.2)');
    }
  }
  speckle(ctx, x, y0, w, y1 - y0, seed, [ST[0], ST[4], ST[3]], 0.07);
}

/** Dark line plus a pale lip under it, across a shaft: where two drums meet */
function drumJoint(ctx: Ctx, x: number, y: number, w: number): void {
  rect(ctx, x, y, w, 1, 'rgba(36, 24, 34, 0.6)');
  rect(ctx, x, y + 1, w, 1, 'rgba(255, 232, 180, 0.2)');
}

export function crack(ctx: Ctx, x: number, y: number, len: number, seed: number): void {
  let cx = x;
  for (let i = 0; i < len; i++) {
    const n = hash2(i, seed, 7);
    px(ctx, cx, y + i, ST[6]);
    if (n < 0.3) { cx -= 1; px(ctx, cx, y + i, ST[6]); }
    else if (n > 0.7) { cx += 1; px(ctx, cx, y + i, ST[6]); }
    if (hash2(i, seed, 8) < 0.5) px(ctx, cx + 1, y + i, ST[1]);
  }
}

/** Diagonal crack running right and down */
function crackDiag(ctx: Ctx, x: number, y: number, len: number, seed: number, slope: number): void {
  let cx = x;
  let cy = y;
  for (let i = 0; i < len; i++) {
    px(ctx, Math.round(cx), cy, ST[6]);
    if (hash2(i, seed, 5) < 0.5) px(ctx, Math.round(cx), cy + 1, ST[5]);
    cx += slope + (hash2(i, seed, 6) - 0.5) * 1.2;
    cy += 1;
  }
}

/** Mossy patch with a ragged lower edge; the tallest columns drip down */
function moss(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number): void {
  for (let xx = 0; xx < w; xx++) {
    const env = Math.pow(Math.sin((Math.PI * (xx + 0.5)) / w), 0.6);
    const d = Math.max(1, Math.round(h * (0.35 + 0.65 * hash2(xx, seed, 3)) * env));
    for (let yy = 0; yy < d; yy++) {
      const n = hash2(xx, yy, seed);
      const c = yy === 0 ? (n < 0.6 ? MOSS[3] : MOSS[2]) : n < 0.25 ? MOSS[0] : n < 0.7 ? MOSS[1] : MOSS[2];
      px(ctx, x + xx, y + yy, c);
    }
  }
}

function vine(ctx: Ctx, x: number, y: number, len: number, seed: number): void {
  for (let i = 0; i < len; i++) {
    const vx = x + Math.round(Math.sin(i * 0.33 + seed) * 1.6);
    px(ctx, vx, y + i, MOSS[1]);
    if (i % 2 === 0) px(ctx, vx + 1, y + i, MOSS[0]);
    if (i % 5 === 2) {
      const s = hash2(i, seed, 5) < 0.5 ? -2 : 1;
      rect(ctx, vx + s, y + i, 2, 2, MOSS[2]);
      px(ctx, vx + s, y + i, MOSS[3]);
    }
  }
}

function tuft(ctx: Ctx, x: number, y: number, seed: number): void {
  for (let i = -2; i <= 2; i++) {
    const hgt = 2 + Math.floor(hash2(i, seed, 1) * 4) - Math.abs(i);
    for (let k = 0; k < Math.max(2, hgt); k++) px(ctx, x + i, y - k, k > 1 ? MOSS[3] : MOSS[2]);
  }
}

/** A leafy bush sitting on a ledge */
export function bush(ctx: Ctx, cx: number, cy: number, r: number): void {
  fillLeafClump(ctx, cx, cy, r, MOSS[0]);
  fillLeafClump(ctx, cx - 1, cy - 1, r - 1, MOSS[1]);
  fillLeafClump(ctx, cx - 2, cy - 2, Math.max(2, r - 3), MOSS[2]);
  speckle(ctx, cx - r, cy - r, r * 2, r, 77, [MOSS[3]], 0.12);
}

/** One loose block (its own bevelled mini wall) */
export function chunk(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number, t: number): void {
  blockWall(ctx, x, y, w, h, h, w + 2, seed, t);
  px(ctx, x, y, 'rgba(0,0,0,0)');
  cut(ctx, [[x - 1, y - 1], [x + 2, y - 1], [x - 1, y + 2]]);
}

/** Missing block: a recess in the wall */
export function hole(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  rect(ctx, x, y, w, h, ST[5]);
  rect(ctx, x, y, w, 2, ST[6]);
  rect(ctx, x, y, 2, h, ST[6]);
  rect(ctx, x + 2, y + h - 1, w - 2, 1, ST[3]);
  speckle(ctx, x + 2, y + 2, w - 3, h - 3, 31, [ST[4], ST[6]], 0.25);
}

const GLYPHS: readonly (readonly string[])[] = [
  ['..#..', '#.#.#', '.###.', '..#..', '.###.', '#.#.#', '..#..'],
  ['#####', '#...#', '#.#.#', '#...#', '..#..', '..#..', '#####'],
  ['#...#', '.#.#.', '..#..', '.#.#.', '#...#', '..#..', '..#..'],
  ['..#..', '.###.', '#.#.#', '..#..', '#.#.#', '.###.', '..#..'],
  ['###..', '..#..', '.##..', '..#..', '.###.', '..#..', '..###'],
  ['.###.', '#...#', '#.#.#', '.###.', '..#..', '.#.#.', '#...#'],
];

function glyphPixels(g: readonly string[], x: number, y: number, s: number, fn: (px: number, py: number) => void): void {
  for (let r = 0; r < g.length; r++) {
    for (let c = 0; c < g[r].length; c++) {
      if (g[r][c] === '#') fn(x + c * s, y + r * s);
    }
  }
}

/** A glyph cut into the stone: dark groove with a lit lower edge */
export function carve(ctx: Ctx, x: number, y: number, k: number, light: string = ST[1], dark: string = ST[6]): void {
  const g = GLYPHS[Math.abs(Math.floor(k)) % GLYPHS.length];
  glyphPixels(g, x + 1, y + 1, 1, (gx, gy) => px(ctx, gx, gy, light));
  glyphPixels(g, x, y, 1, (gx, gy) => px(ctx, gx, gy, dark));
}

/** A glowing rune: soft halo, bright tube, white-hot spots */
export function rune(ctx: Ctx, x: number, y: number, k: number, s = 1, colour = CYAN, halo = 'rgba(44, 246, 255, 0.16)'): void {
  const g = GLYPHS[Math.abs(Math.floor(k)) % GLYPHS.length];
  glyphPixels(g, x, y, s, (gx, gy) => rect(ctx, gx - 2, gy - 2, s + 4, s + 4, halo));
  glyphPixels(g, x, y, s, (gx, gy) => rect(ctx, gx - 1, gy - 1, s + 2, s + 2, halo));
  glyphPixels(g, x, y, s, (gx, gy) => rect(ctx, gx, gy, s, s, colour));
  glyphPixels(g, x, y, s, (gx, gy) => {
    if (hash2(gx, gy, 5) < 0.4) rect(ctx, gx, gy, Math.max(1, s - 1), Math.max(1, s - 1), '#e8ffff');
  });
}

/** Fire: column-wise tongues, hot white-yellow core, orange body, red edges, with sparks above */
export function flame(ctx: Ctx, cx: number, baseY: number, w: number, h: number, seed: number, sway = 0): void {
  const half = w / 2;
  const tongues = w >= 24 ? 5 : 3;
  for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
    const u = (x - cx) / half;
    const env = Math.pow(Math.max(0, 1 - u * u), 0.75);
    const ph = ((u * tongues) / 2 + 100.5) % 1;
    const tri = Math.abs(ph * 2 - 1);
    const colH = Math.round(h * env * (0.5 + 0.5 * (1 - tri)) * (0.82 + 0.18 * hash2(x, seed, 1)));
    for (let k = 0; k < colH; k++) {
      const v = k / colH;
      const heat = (1 - Math.abs(u) * 1.15) * (1 - v * 0.8) + (hash2(x, k, seed) - 0.5) * 0.12;
      const c = heat > 0.68 ? '#fff6c4' : heat > 0.5 ? '#ffe05a' : heat > 0.3 ? '#ffa12a' : heat > 0.14 ? '#ff5f1f' : '#c9231b';
      px(ctx, x + Math.round(sway * v * v), baseY - k - 1, c);
    }
  }
  // Sparks drifting up
  for (let i = 0; i < 7; i++) {
    const sx = Math.round(cx + (hash2(i, seed, 11) - 0.5) * w * 1.1);
    const sy = Math.round(baseY - h - 2 - hash2(i, seed, 12) * h * 0.55);
    px(ctx, sx, sy, i % 3 === 0 ? '#fff0a0' : '#ff9a2a');
  }
}

/** Soft warm light around a fire */
export function fireGlow(ctx: Ctx, cx: number, cy: number, r: number, colour = '255, 140, 40', a = 0.45): void {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, `rgba(${colour}, ${a})`);
  g.addColorStop(1, `rgba(${colour}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/**
 * Last step: one pass that makes edges crisp (alpha threshold), lifts the lit top and left
 * rims and adds a dark outline around the silhouette.
 */
export function finish(ctx: Ctx, w: number, h: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] >= 110 ? 1 : 0;
  const at = (x: number, y: number, oob: number): number => (x < 0 || y < 0 || x >= w || y >= h ? oob : solid[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      if (solid[i]) {
        d[p + 3] = 255;
        const lift = !at(x, y - 1, 1) ? 50 : !at(x - 1, y, 1) ? 32 : 0;
        if (lift) {
          d[p] = Math.min(255, d[p] + lift);
          d[p + 1] = Math.min(255, d[p + 1] + lift);
          d[p + 2] = Math.min(255, d[p + 2] + lift * 0.7);
        }
      } else if (at(x, y - 1, 0) || at(x, y + 1, 0) || at(x - 1, y, 0) || at(x + 1, y, 0)) {
        d[p] = OUT_RGB[0]; d[p + 1] = OUT_RGB[1]; d[p + 2] = OUT_RGB[2]; d[p + 3] = 255;
      } else {
        d[p + 3] = 0;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Dark oval under the sprite, drawn behind everything */
export function groundShadow(ctx: Ctx, cx: number, h: number, rx: number, ry: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  for (let y = h - ry; y < h; y++) {
    const v = (y - (h - 1)) / ry;
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - v * v)));
    rect(ctx, cx - half, y, half * 2, 1, 'rgba(24, 14, 34, 0.4)');
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------

/** Weathered fluted stone column on a stepped plinth, with an Ionic capital or a broken top */
export function createRuinColumnSprite(broken: boolean): HTMLCanvasElement {
  const width = 60;
  const height = 170;
  const [canvas, ctx] = createCanvas(width, height);
  const seed = broken ? 31 : 17;
  const SX = 12;
  const SW = 36;
  const FOOT = height - 22;

  // Plinth and torus
  blockWall(ctx, 4, height - 16, 52, 16, 8, 28, seed, 2.4, 1.5);
  rect(ctx, 4, height - 16, 52, 1, ST[0]);
  roll(ctx, 8, FOOT, 44, 6);

  // Shaft
  const topY = broken ? 44 : 18;
  const ragged = (i: number): number => {
    const slope = Math.round(10 - i * 0.4);
    const jag = Math.floor(hash2(i, seed, 1) * 4) - 1 + (i % 11 === 4 ? 4 : 0);
    return topY + slope + jag;
  };
  shaft(ctx, SX, topY, FOOT, SW, seed, 6, broken ? ragged : undefined);
  for (let y = FOOT - 34; y > topY + 14; y -= 34) drumJoint(ctx, SX, y, SW);

  if (broken) {
    // Broken face: pale fracture with dark inner pits, plus a spall at the edge
    for (let i = 0; i < SW; i++) {
      const yt = ragged(i);
      px(ctx, SX + i, yt, ST[0]);
      px(ctx, SX + i, yt + 1, ST[1]);
      if (hash2(i, 5, seed) < 0.3) px(ctx, SX + i, yt + 2, ST[5]);
    }
    moss(ctx, SX + 4, ragged(4) + 1, 11, 4, seed);
    chunk(ctx, 38, height - 9, 14, 9, seed + 5, 2.2);
    chunk(ctx, 2, height - 6, 9, 6, seed + 9, 3);
    tuft(ctx, 54, height - 10, 3);
  } else {
    // Ionic capital: abacus, echinus, volutes, neck ring
    roll(ctx, 6, 4, 48, 5);
    roll(ctx, 16, 9, 28, 6);
    for (const cx of [12, 48]) {
      disk(ctx, cx, 13, 4, ST[3]);
      disk(ctx, cx - 1, 12, 3, ST[1]);
      disk(ctx, cx - 1, 12, 1, ST[5]);
      px(ctx, cx - 2, 11, ST[0]);
    }
    roll(ctx, 11, 15, 38, 3);
    cut(ctx, [[49, 3], [55, 3], [55, 8], [51, 6]]);
    // Carved band below the capital and a glowing rune
    rect(ctx, SX, 24, SW, 6, ST[4]);
    rect(ctx, SX, 24, SW, 1, ST[6]);
    for (let gx = 15; gx < 44; gx += 7) carve(ctx, gx, 28, gx / 7, ST[3], ST[6]);
    moss(ctx, 8, 3, 14, 3, seed);
    vine(ctx, 14, 30, 46, 1);
    vine(ctx, 45, 30, 26, 4);
  }
  crack(ctx, 27, topY + 36, 40, seed);
  moss(ctx, 12, FOOT - 14, 12, 14, seed + 2);
  moss(ctx, 38, FOOT - 8, 10, 8, seed + 3);
  moss(ctx, 6, height - 17, 16, 3, seed + 4);
  tuft(ctx, 8, height, 5);

  finish(ctx, width, height);
  if (!broken) rune(ctx, 27, 76, 3);
  groundShadow(ctx, 30, height, 30, 5);
  return canvas;
}

/** Ruined stone archway: two ashlar pillars and a cracked, carved lintel with a missing end */
export function createRuinArchSprite(): HTMLCanvasElement {
  const width = 220;
  const height = 180;
  const [canvas, ctx] = createCanvas(width, height);

  for (const [x, s] of [[16, 41], [170, 57]] as const) {
    const w = 36;
    const top = x === 16 ? 40 : 34;
    blockWall(ctx, x, top, w, height - 12 - top, 14, 36, s, 1.8, 2.2);
    // Shaded right edge and shadow under the lintel
    rect(ctx, x + w - 5, top, 5, height - 12 - top, 'rgba(40, 20, 44, 0.22)');
    rect(ctx, x + w - 2, top, 2, height - 12 - top, 'rgba(40, 20, 44, 0.25)');
    // Plinth
    blockWall(ctx, x - 3, height - 12, w + 6, 12, 12, 21, s + 1, 2.4, 1.4);
    rect(ctx, x - 3, height - 12, w + 6, 1, ST[0]);
    moss(ctx, x - 2, height - 14, 16, 4, s);
    tuft(ctx, x + w + 1, height - 1, s);
  }
  // Right pillar capital with a stub of lintel
  blockWall(ctx, 166, 28, 44, 8, 8, 22, 61, 1.3, 1);
  rect(ctx, 166, 28, 44, 1, ST[0]);
  rect(ctx, 166, 36, 44, 2, ST[5]);
  moss(ctx, 170, 27, 20, 4, 63);

  // Lintel with a ragged broken end
  const lintel: Pt[] = [[8, 24], [150, 24], [153, 28], [151, 32], [158, 35], [152, 39], [156, 44], [8, 44]];
  clipPoly(ctx, lintel);
  blockWall(ctx, 8, 24, 152, 20, 20, 46, 71, 1.6, 1.8);
  rect(ctx, 8, 24, 152, 3, ST[0]);
  rect(ctx, 8, 27, 152, 1, ST[2]);
  rect(ctx, 8, 41, 152, 3, ST[5]);
  rect(ctx, 8, 41, 152, 1, ST[6]);
  rect(ctx, 8, 28, 152, 11, 'rgba(60, 40, 40, 0.25)');
  ctx.restore();
  // Frieze of carved glyphs
  for (let x = 16, k = 0; x < 140; x += 12, k++) carve(ctx, x, 30, k * 7 + 2);
  crack(ctx, 138, 26, 16, 5);
  crackDiag(ctx, 60, 24, 10, 8, 0.4);
  moss(ctx, 20, 21, 26, 4, 9);
  moss(ctx, 100, 21, 18, 3, 12);
  // Shadow under the lintel on the pillars
  rect(ctx, 16, 44, 36, 7, 'rgba(20, 10, 30, 0.38)');
  rect(ctx, 16, 51, 36, 4, 'rgba(20, 10, 30, 0.18)');

  // Fallen blocks at the foot
  clipPoly(ctx, [[150, 180], [158, 162], [194, 160], [204, 180]]);
  blockWall(ctx, 148, 158, 58, 22, 11, 27, 83, 2.4, 1.6);
  ctx.restore();
  chunk(ctx, 124, height - 8, 18, 8, 91, 2.4);
  chunk(ctx, 142, height - 14, 14, 8, 93, 3);
  moss(ctx, 156, 158, 18, 4, 7);
  tuft(ctx, 206, height, 8);

  // Vines and cracks on the pillars
  vine(ctx, 22, 44, 44, 2);
  vine(ctx, 48, 44, 28, 5);
  vine(ctx, 74, 44, 20, 8);
  vine(ctx, 114, 44, 32, 11);
  vine(ctx, 176, 38, 56, 14);
  crackDiag(ctx, 28, 82, 36, 21, 0.25);
  crack(ctx, 195, 70, 40, 33);
  for (const [x, y] of [[24, 110], [190, 124]] as const) hole(ctx, x, y, 10, 8);

  finish(ctx, width, height);
  rune(ctx, 26, 92, 2);
  rune(ctx, 184, 90, 4);
  groundShadow(ctx, 110, height, 106, 5);
  return canvas;
}

/** Tall obelisk: sunlit and shaded faces, rows of hieroglyphs and a gilded pyramidion */
export function createObeliskSprite(): HTMLCanvasElement {
  const width = 54;
  const height = 210;
  const [canvas, ctx] = createCanvas(width, height);
  const XS = 28;
  const xl = (y: number): number => 16 - ((y - 30) * 6) / 180;
  const xr = (y: number): number => 38 + ((y - 30) * 6) / 180;

  // Stepped plinth
  blockWall(ctx, 4, 200, 46, 10, 10, 23, 5, 2.4, 1.6);
  rect(ctx, 4, 200, 46, 1, ST[0]);
  blockWall(ctx, 7, 194, 40, 6, 6, 20, 6, 1.8, 1.8);
  rect(ctx, 7, 194, 40, 1, ST[0]);

  // Shaft
  const shaftPts: Pt[] = [[10, 196], [16, 30], [38, 30], [44, 196]];
  toneFill(ctx, shaftPts, (x, y) => {
    const l = xl(y);
    const r = xr(y);
    let b = x < XS ? 0.8 + ((x - l) / (XS - l)) * 1.3 : 3.4 + ((x - XS) / (r - XS)) * 1.2;
    if (x === XS || x === XS - 1) b += 0.6;
    b += (hash2(Math.floor(x / 3), Math.floor(y / 6), 4) - 0.5) * 0.7;
    return b;
  });
  speckleIn(ctx, shaftPts, 8, 30, 38, 166, 7, [ST[0], ST[4], ST[5]], 0.06);
  // Hieroglyph columns
  for (let y = 44, k = 0; y < 186; y += 16, k++) {
    carve(ctx, 18 + Math.round((y - 30) * -0.03), y, k * 3 + 1, ST[1], ST[5]);
    carve(ctx, 31, y + 2, k * 5 + 2, ST[3], ST[6]);
  }
  rect(ctx, xl(190) + 1, 40, 1, 150, 'rgba(255, 235, 190, 0.25)');
  crack(ctx, 22, 112, 38, 3);
  hole(ctx, 33, 160, 6, 6);
  // Gilded collar and pyramidion
  fillPoly(ctx, [[16, 30], [27, 6], [38, 30]], GOLD[2]);
  fillPoly(ctx, [[27, 6], [38, 30], [27, 30]], GOLD[1]);
  fillPoly(ctx, [[27, 6], [32, 18], [38, 30], [34, 30]], GOLD[0]);
  fillPoly(ctx, [[27, 7], [22, 18], [18, 28], [21, 28], [26, 14]], GOLD[3]);
  rect(ctx, 16, 30, 22, 3, GOLD[1]);
  rect(ctx, 16, 30, 11, 1, GOLD[3]);
  rect(ctx, 28, 32, 10, 1, GOLD[0]);
  speckle(ctx, 18, 12, 18, 18, 2, [GOLD[3], GOLD[0]], 0.08);
  moss(ctx, 9, 190, 14, 5, 8);
  moss(ctx, 7, 193, 6, 6, 9);
  tuft(ctx, 49, height, 4);

  finish(ctx, width, height);
  rune(ctx, 18, 78, 0);
  rune(ctx, 18, 126, 3);
  groundShadow(ctx, 27, height, 25, 4);
  return canvas;
}

/** Tumbled stone blocks, a broken drum and a few chips */
export function createRubbleSprite(): HTMLCanvasElement {
  const width = 80;
  const height = 34;
  const [canvas, ctx] = createCanvas(width, height);

  const box = (x: number, y: number, w: number, h: number, t: number, depth: number, seed: number): void => {
    // Top face, front face, shaded right side: an oblique block
    fillPoly(ctx, [[x, y + depth], [x + depth, y], [x + w + depth, y], [x + w, y + depth]], tone(t - 1.4));
    speckle(ctx, x + depth, y, w, depth, seed, [ST[0], ST[2]], 0.2);
    blockWall(ctx, x, y + depth, w, h - depth, h - depth, w + 4, seed, t, 1.2);
    fillPoly(ctx, [[x + w, y + depth], [x + w + depth, y], [x + w + depth, y + h - depth], [x + w, y + h]], tone(t + 2.2));
    speckle(ctx, x + w, y + depth, depth, h - depth - 1, seed + 1, [ST[6], ST[4]], 0.2);
  };
  box(30, 6, 24, 28, 2.2, 5, 11);
  box(2, 16, 22, 18, 2.6, 4, 12);
  box(56, 20, 16, 14, 2.8, 4, 13);
  box(41, 0, 10, 8, 1.8, 3, 14);
  // Broken drum lying in front with flutes
  for (let y = 25; y < 34; y++) {
    const b = 0.5 + ((y - 25) / 9) * 3.2 + (y % 3 === 0 ? 0.8 : 0);
    rect(ctx, 16, y, 26, 1, tone(b));
  }
  rect(ctx, 41, 25, 3, 9, ST[2]);
  rect(ctx, 41, 26, 1, 7, ST[0]);
  cut(ctx, [[15, 24], [20, 24], [17, 28], [20, 31], [16, 34], [15, 34]]);
  crack(ctx, 40, 14, 10, 2);
  crackDiag(ctx, 8, 21, 9, 4, 0.3);
  moss(ctx, 31, 5, 20, 3, 5);
  moss(ctx, 3, 15, 10, 3, 6);
  tuft(ctx, 62, 20, 2);
  tuft(ctx, 5, 34, 3);
  // Chips
  for (const [x, y, w, h] of [[0, 30, 5, 4], [72, 28, 6, 6], [26, 31, 4, 3], [52, 31, 5, 3]] as const) {
    blockWall(ctx, x, y, w, h, h, w + 2, x, 2.8);
  }

  finish(ctx, width, height);
  groundShadow(ctx, 40, height, 40, 4);
  return canvas;
}

/** Colossal robed guardian on a plinth: nemes, crown, gilded collar, crossed crook and flail */
export function createRuinStatueSprite(): HTMLCanvasElement {
  const width = 90;
  const height = 250;
  const [canvas, ctx] = createCanvas(width, height);

  // Plinth: three tiers
  blockWall(ctx, 8, 232, 74, 18, 9, 26, 3, 2.6, 1.6);
  rect(ctx, 8, 232, 74, 1, ST[0]);
  blockWall(ctx, 14, 214, 62, 18, 9, 22, 4, 2.2, 1.6);
  rect(ctx, 14, 232, 62, 2, 'rgba(20, 10, 30, 0.3)');
  rect(ctx, 28, 217, 34, 11, ST[5]);
  rect(ctx, 28, 217, 34, 1, ST[6]);
  rect(ctx, 28, 228, 34, 1, ST[2]);
  blockWall(ctx, 10, 206, 70, 8, 8, 70, 5, 1.2, 1.6);
  rect(ctx, 10, 206, 70, 1, ST[0]);
  rect(ctx, 10, 213, 70, 1, ST[5]);

  // Robe with folds, widening from the shoulders to the hem
  const robe: Pt[] = [[27, 92], [31, 86], [59, 86], [63, 92], [69, 206], [21, 206]];
  toneFill(ctx, robe, (x, y) => {
    const xx = x + Math.round(Math.sin(y * 0.07 + x * 0.05) * 1.3);
    const u = ((xx % 7) + 7) % 7;
    let b = 0.7 + ((x - 22) / 46) * 3.3;
    if (u === 0) b += 1.1;
    else if (u === 1) b += 0.4;
    else if (u === 5) b -= 0.5;
    return b;
  });
  speckleIn(ctx, robe, 22, 92, 46, 112, 6, [ST[0], ST[4]], 0.06);
  rect(ctx, 21, 200, 48, 1, ST[5]);
  rect(ctx, 21, 201, 48, 5, 'rgba(60, 40, 40, 0.25)');
  for (let x = 23; x < 68; x += 4) px(ctx, x, 203, GOLD[1]);
  crackDiag(ctx, 36, 150, 38, 9, 0.4);

  // Crossed arms: two sleeves with fists
  const sleeve = (x0: number, y0: number, x1: number, y1: number, t: number): void => {
    pixelLine(ctx, x0, y0, x1, y1, tone(t + 1.4), 8);
    pixelLine(ctx, x0, y0, x1, y1, tone(t), 6);
    pixelLine(ctx, x0, y0 - 2, x1, y1 - 2, tone(t - 1), 2);
  };
  sleeve(29, 100, 52, 114, 3);
  sleeve(58, 100, 36, 113, 3.6);
  sleeve(29, 100, 52, 114, 2.4);
  rect(ctx, 50, 113, 7, 7, ST[2]);
  rect(ctx, 50, 113, 7, 1, ST[0]);
  rect(ctx, 33, 112, 7, 7, ST[3]);
  rect(ctx, 33, 112, 7, 1, ST[1]);
  // Crook and flail hang from the fists
  for (let y = 119; y < 172; y++) {
    px(ctx, 36, y, GOLD[y % 8 < 2 ? 0 : 2]);
    px(ctx, 37, y, GOLD[1]);
    px(ctx, 38, y, GOLD[0]);
  }
  rect(ctx, 33, 172, 6, 3, GOLD[1]);
  rect(ctx, 31, 175, 3, 3, GOLD[1]);
  px(ctx, 32, 176, GOLD[3]);
  for (let y = 119; y < 138; y++) px(ctx, 53, y, GOLD[y % 6 < 2 ? 0 : 1]);
  for (const dx of [-3, 0, 3]) {
    pixelLine(ctx, 53, 137, 53 + dx, 156, GOLD[1], 1);
    disk(ctx, 53 + dx, 157, 1, GOLD[2]);
  }

  // Wide gilded collar with lapis beads
  for (let yy = 0; yy < 13; yy++) {
    const half = Math.round(16 * Math.sqrt(1 - Math.pow(yy / 14, 2)));
    for (let x = 45 - half; x <= 45 + half; x++) {
      const bead = (x + yy) % 3 === 0;
      const lit = x < 45 ? 0 : 1;
      px(ctx, x, 86 + yy, yy % 4 === 3 ? (bead ? '#2a8fa8' : '#1c5a72') : bead ? GOLD[2 - lit] : GOLD[1 - lit]);
    }
  }
  rect(ctx, 31, 86, 28, 1, GOLD[3]);

  // Head: nemes lappets, face, brow band, tall crown
  toneFill(ctx, [[33, 52], [37, 42], [53, 42], [57, 52], [59, 66], [57, 92], [52, 78], [38, 78], [33, 92], [31, 66]], (x, y) => {
    const stripe = y % 4 === 0 ? 0.9 : 0;
    return 1.6 + ((x - 31) / 28) * 2.2 + stripe;
  });
  toneFill(ctx, [[37, 50], [53, 50], [52, 76], [45, 80], [38, 76]], (x) => 0.9 + ((x - 37) / 16) * 2.6);
  rect(ctx, 38, 76, 14, 2, 'rgba(60, 40, 40, 0.3)');
  rect(ctx, 41, 78, 8, 9, ST[3]);
  rect(ctx, 41, 78, 8, 1, ST[5]);
  rect(ctx, 33, 46, 24, 4, GOLD[1]);
  rect(ctx, 33, 46, 24, 1, GOLD[3]);
  rect(ctx, 44, 40, 3, 6, GOLD[2]);
  toneFill(ctx, [[39, 44], [40, 24], [43, 14], [48, 14], [50, 24], [51, 44]], (x) => 1 + ((x - 39) / 12) * 3);
  disk(ctx, 45, 14, 3, ST[2]);
  px(ctx, 44, 12, ST[0]);
  rect(ctx, 40, 32, 10, 2, GOLD[1]);
  // Face features: brows, sockets, nose with a chipped tip, mouth, braided beard
  rect(ctx, 38, 54, 6, 1, ST[5]);
  rect(ctx, 47, 54, 6, 1, ST[5]);
  rect(ctx, 39, 56, 5, 3, ST[6]);
  rect(ctx, 47, 56, 5, 3, ST[6]);
  px(ctx, 44, 60, ST[1]);
  for (let y = 58; y < 67; y++) {
    px(ctx, 45, y, ST[4]);
    px(ctx, 44, y, ST[0]);
  }
  rect(ctx, 44, 66, 3, 2, ST[5]);
  rect(ctx, 41, 70, 9, 1, ST[6]);
  rect(ctx, 41, 71, 9, 1, ST[1]);
  for (let y = 79; y < 87; y += 2) rect(ctx, 42, y, 6, 1, ST[5]);
  crack(ctx, 38, 62, 12, 5);
  moss(ctx, 22, 186, 18, 14, 3);
  moss(ctx, 30, 84, 12, 5, 7);
  moss(ctx, 10, 229, 20, 4, 8);
  moss(ctx, 16, 211, 12, 3, 5);
  vine(ctx, 62, 100, 60, 3);
  vine(ctx, 24, 214, 18, 2);
  tuft(ctx, 78, 250, 6);

  finish(ctx, width, height);
  // Glowing eyes and plinth runes
  for (const x of [40, 48]) {
    rect(ctx, x - 1, 56, 5, 4, 'rgba(44, 246, 255, 0.2)');
    rect(ctx, x, 57, 3, 2, CYAN);
    px(ctx, x + 1, 57, '#e8ffff');
  }
  rune(ctx, 31, 219, 0);
  rune(ctx, 42, 219, 1);
  rune(ctx, 53, 219, 4);
  groundShadow(ctx, 45, height, 44, 5);
  return canvas;
}

/** Temple front: stepped stylobate, four fluted columns, carved entablature and a broken pediment */
export function createRuinTempleSprite(): HTMLCanvasElement {
  const width = 240;
  const height = 190;
  const [canvas, ctx] = createCanvas(width, height);

  // Steps
  blockWall(ctx, 0, 180, 240, 10, 10, 34, 2, 2.4, 1.6);
  rect(ctx, 0, 180, 240, 1, ST[0]);
  blockWall(ctx, 8, 172, 224, 8, 8, 32, 3, 1.8, 1.6);
  rect(ctx, 8, 172, 224, 1, ST[0]);
  rect(ctx, 8, 180, 224, 1, ST[5]);
  blockWall(ctx, 14, 164, 212, 8, 8, 30, 4, 1.4, 1.6);
  rect(ctx, 14, 164, 212, 1, ST[0]);
  rect(ctx, 14, 172, 212, 1, ST[5]);

  // Doorway: jambs, dark interior, a glowing sigil
  blockWall(ctx, 94, 66, 6, 98, 12, 6, 7, 1.5);
  blockWall(ctx, 140, 66, 6, 98, 12, 6, 8, 3.4);
  rect(ctx, 100, 72, 40, 92, '#150f20');
  const gi = ctx.createLinearGradient(0, 72, 0, 164);
  gi.addColorStop(0, 'rgba(60, 30, 80, 0)');
  gi.addColorStop(1, 'rgba(70, 40, 110, 0.55)');
  ctx.fillStyle = gi;
  ctx.fillRect(100, 72, 40, 92);
  rect(ctx, 100, 72, 40, 3, '#07040c');
  blockWall(ctx, 92, 60, 56, 12, 12, 56, 9, 1.4, 1.4);
  rect(ctx, 92, 60, 56, 1, ST[0]);
  rect(ctx, 92, 72, 56, 1, ST[6]);
  // Steps up to the door
  for (let y = 154; y < 164; y += 3) {
    rect(ctx, 102, y, 36, 1, 'rgba(120, 90, 160, 0.5)');
    rect(ctx, 102, y + 1, 36, 2, 'rgba(10, 6, 20, 0.45)');
  }

  // Columns
  const COLS = [22, 70, 150, 198];
  for (const x of COLS) {
    const s = x * 3;
    // Base torus, shaft, necking and capital
    roll(ctx, x - 2, 158, 26, 6);
    shaft(ctx, x, 70, 158, 22, s, 5);
    for (const y of [100, 130]) drumJoint(ctx, x, y, 22);
    rect(ctx, x, 66, 22, 4, ST[3]);
    roll(ctx, x - 1, 62, 24, 4);
    roll(ctx, x - 3, 54, 28, 8);
    rect(ctx, x - 3, 54, 28, 1, ST[0]);
    crack(ctx, x + 8 + (s % 5), 80 + (s % 20), 30, s);
    moss(ctx, x - 1, 146, 14, 12, s);
  }
  // Wear on the capitals
  cut(ctx, [[25, 53], [31, 53], [25, 57]]);
  cut(ctx, [[196, 61], [202, 61], [200, 55], [196, 55]]);
  blockWall(ctx, 150, 54, 22, 10, 10, 24, 5, 1);
  roll(ctx, 147, 54, 28, 8);

  // Entablature: architrave, triglyph frieze and cornice
  blockWall(ctx, 10, 46, 220, 8, 8, 44, 11, 1.8, 1.4);
  rect(ctx, 10, 46, 220, 1, ST[0]);
  rect(ctx, 10, 53, 220, 1, ST[5]);
  rect(ctx, 14, 49, 212, 3, ST[4]);
  for (let x = 16, k = 0; x < 222; x += 10, k++) {
    if (k % 2 === 0) {
      rect(ctx, x, 49, 1, 3, ST[6]);
      rect(ctx, x + 2, 49, 1, 3, ST[6]);
    } else {
      carve(ctx, x - 1, 47, k, ST[3], ST[6]);
    }
  }
  moss(ctx, 20, 43, 24, 4, 4);

  // Pediment with a recessed tympanum and a gilded sun
  const ped: Pt[] = [[10, 46], [120, 4], [183, 27], [186, 31], [179, 35], [182, 40], [176, 46]];
  clipPoly(ctx, ped);
  blockWall(ctx, 10, 4, 180, 44, 11, 40, 21, 1.6, 2.6);
  ctx.restore();
  const tymp: Pt[] = [[30, 43], [120, 13], [165, 29], [160, 43]];
  toneFill(ctx, tymp, (x, y) => 4.2 + ((x - 30) / 140) * 0.8 - (y < 20 ? 0.4 : 0));
  speckleIn(ctx, tymp, 30, 13, 140, 30, 3, [ST[5], ST[3]], 0.1);
  fillPoly(ctx, [[10, 46], [120, 4], [120, 8], [14, 46]], ST[0]);
  fillPoly(ctx, [[120, 4], [183, 27], [183, 31], [120, 8]], ST[2]);
  fillPoly(ctx, [[10, 46], [14, 46], [120, 8], [120, 4]], ST[1]);
  disk(ctx, 100, 36, 6, GOLD[1]);
  disk(ctx, 99, 35, 4, GOLD[2]);
  px(ctx, 98, 34, GOLD[3]);
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    pixelLine(ctx, 100 + Math.round(Math.cos(ang) * 8), 36 + Math.round(Math.sin(ang) * 8), 100 + Math.round(Math.cos(ang) * 11), 36 + Math.round(Math.sin(ang) * 11), GOLD[0], 1);
  }
  crackDiag(ctx, 150, 28, 14, 6, -0.6);
  moss(ctx, 118, 3, 22, 4, 13);

  // Fallen blocks, vines and plants
  clipPoly(ctx, [[190, 164], [200, 148], [226, 150], [236, 164]]);
  blockWall(ctx, 188, 146, 50, 20, 10, 24, 31, 2.4, 1.6);
  ctx.restore();
  chunk(ctx, 176, 166, 16, 8, 33, 2.6);
  chunk(ctx, 226, 168, 12, 6, 34, 3);
  for (const [x, l, s] of [[26, 34, 1], [74, 24, 2], [154, 40, 3], [112, 20, 4], [203, 30, 5]] as const) vine(ctx, x, 62, l, s);
  moss(ctx, 16, 163, 30, 4, 15);
  moss(ctx, 120, 163, 24, 3, 16);
  bush(ctx, 8, 176, 6);
  bush(ctx, 232, 176, 5);
  tuft(ctx, 4, 190, 7);

  finish(ctx, width, height);
  // Glowing sigil over the door and in the doorway
  rune(ctx, 117, 63, 5);
  rect(ctx, 114, 112, 12, 12, 'rgba(44, 246, 255, 0.15)');
  disk(ctx, 120, 118, 4, 'rgba(44, 246, 255, 0.35)');
  disk(ctx, 120, 118, 2, CYAN);
  px(ctx, 119, 117, '#ffffff');
  groundShadow(ctx, 120, height, 118, 4);
  return canvas;
}

/** Stepped ziggurat with a central stairway, carved and glowing friezes and a beacon fire on top */
export function createRuinPyramidSprite(): HTMLCanvasElement {
  const width = 240;
  const height = 200;
  const [canvas, ctx] = createCanvas(width, height);
  const tiers: Array<[number, number, number, number]> = [
    [0, 240, 152, 48],
    [22, 218, 110, 42],
    [44, 196, 72, 38],
    [66, 174, 38, 34],
  ];
  tiers.forEach(([x0, x1, y0, h], i) => {
    const w = x1 - x0;
    blockWall(ctx, x0, y0, w, h, 9, 24, 10 + i, 1.8, 2.2);
    // Right side in shade, lit lip and shadow under it
    rect(ctx, x0 + Math.round(w * 0.68), y0, w - Math.round(w * 0.68), h, 'rgba(40, 20, 50, 0.2)');
    rect(ctx, x0 + Math.round(w * 0.86), y0, w - Math.round(w * 0.86), h, 'rgba(40, 20, 50, 0.16)');
    rect(ctx, x0, y0, w, 3, ST[0]);
    rect(ctx, x0, y0 + 3, w, 1, ST[2]);
    rect(ctx, x0, y0 + 4, w, 3, 'rgba(20, 10, 30, 0.35)');
    // Frieze band: step-fret pattern
    const by = y0 + Math.round(h * 0.45);
    rect(ctx, x0, by, w, 8, ST[4]);
    rect(ctx, x0, by, w, 1, ST[6]);
    rect(ctx, x0, by + 8, w, 1, ST[1]);
    for (let x = x0 + 4; x < x1 - 6; x += 8) {
      rect(ctx, x, by + 2, 5, 1, ST[6]);
      rect(ctx, x + 4, by + 2, 1, 4, ST[6]);
      rect(ctx, x + 1, by + 5, 4, 1, ST[6]);
      rect(ctx, x + 1, by + 3, 1, 3, ST[6]);
      rect(ctx, x, by + 3, 1, 4, ST[2]);
    }
  });

  // Stairway: narrows towards the top, lit treads and dark risers, flanking walls
  const half = (y: number): number => Math.round(10 + ((y - 38) / 162) * 13);
  for (let y = 38; y < 200; y += 5) {
    const hw = half(y);
    rect(ctx, 120 - hw, y, hw * 2, 2, ST[1]);
    rect(ctx, 120 - hw, y, hw * 2, 1, ST[0]);
    rect(ctx, 120 - hw, y + 2, hw * 2, 3, ST[4]);
    rect(ctx, 120 - hw, y + 4, hw * 2, 1, ST[5]);
    rect(ctx, 120 + Math.round(hw * 0.4), y, hw - Math.round(hw * 0.4), 5, 'rgba(40, 20, 50, 0.22)');
    rect(ctx, 120 - hw - 3, y, 3, 5, y % 10 === 8 ? ST[2] : ST[1]);
    rect(ctx, 120 + hw, y, 3, 5, ST[4]);
  }
  // Worn spots in the steps
  for (const [x, y] of [[112, 170], [124, 150], [118, 185]] as const) rect(ctx, x, y, 6, 2, ST[5]);
  moss(ctx, 100, 192, 14, 5, 3);
  moss(ctx, 128, 176, 10, 4, 4);

  // Shrine and roof slab
  blockWall(ctx, 98, 20, 44, 18, 9, 22, 21, 1.8, 1.8);
  rect(ctx, 98, 20, 44, 1, ST[0]);
  rect(ctx, 112, 24, 16, 14, '#150f20');
  rect(ctx, 112, 24, 16, 2, '#07040c');
  const gs = ctx.createLinearGradient(0, 24, 0, 38);
  gs.addColorStop(0, 'rgba(255, 42, 133, 0)');
  gs.addColorStop(1, 'rgba(255, 42, 133, 0.5)');
  ctx.fillStyle = gs;
  ctx.fillRect(112, 24, 16, 14);
  blockWall(ctx, 94, 15, 52, 5, 5, 26, 22, 1, 1.4);
  rect(ctx, 94, 15, 52, 1, ST[0]);
  rect(ctx, 94, 20, 52, 1, ST[5]);

  // Plants on the ledges and rubble at the foot
  bush(ctx, 214, 152, 7);
  bush(ctx, 32, 111, 6);
  bush(ctx, 180, 73, 5);
  bush(ctx, 74, 39, 4);
  moss(ctx, 4, 150, 22, 4, 6);
  moss(ctx, 150, 108, 24, 3, 7);
  crack(ctx, 170, 156, 34, 3);
  crack(ctx, 60, 118, 26, 6);
  hole(ctx, 190, 176, 12, 8);
  hole(ctx, 36, 90, 10, 7);
  chunk(ctx, 196, 188, 26, 12, 41, 2.6);
  chunk(ctx, 220, 192, 14, 8, 42, 3);
  chunk(ctx, 4, 192, 12, 8, 43, 2.6);
  // Crumbled right corner of the lowest tier
  cut(ctx, [[238, 152], [240, 152], [240, 160], [236, 157]]);

  finish(ctx, width, height);
  // Glowing runes in the middle frieze and on the shrine, beacon fire above
  for (let x = 54, k = 0; x < 100; x += 12, k++) rune(ctx, x, 79, k + 1);
  for (let x = 144, k = 0; x < 190; x += 12, k++) rune(ctx, x, 79, k + 4);
  fireGlow(ctx, 120, 10, 36, '255, 60, 150', 0.4);
  fireGlow(ctx, 120, 12, 22, '255, 160, 50', 0.4);
  flame(ctx, 120, 16, 24, 14, 5, 1);
  groundShadow(ctx, 120, height, 120, 4);
  return canvas;
}

/** Long crumbling stone wall with ragged top, a doorway with a carved lintel and fallen blocks */
export function createRuinWallSprite(): HTMLCanvasElement {
  const width = 200;
  const height = 110;
  const [canvas, ctx] = createCanvas(width, height);

  const left: Pt[] = [
    [0, 110], [0, 42], [8, 38], [14, 41], [30, 34], [40, 38], [46, 44], [60, 50], [66, 40], [70, 34], [80, 20], [90, 23],
    [96, 19], [110, 22], [120, 20], [124, 26], [124, 110],
  ];
  const right: Pt[] = [[150, 110], [150, 60], [164, 58], [176, 52], [188, 60], [194, 56], [200, 70], [200, 110]];
  clipPoly(ctx, left);
  blockWall(ctx, 0, 18, 126, 92, 11, 22, 3, 1.9, 1.8);
  ctx.restore();
  clipPoly(ctx, right);
  blockWall(ctx, 148, 50, 52, 60, 11, 22, 4, 2.2, 1.6);
  ctx.restore();
  // Capstone shadow bands and weathering
  rect(ctx, 0, 100, 124, 10, 'rgba(20, 10, 30, 0.18)');
  rect(ctx, 150, 100, 50, 10, 'rgba(20, 10, 30, 0.18)');
  for (const [x, y, w, h] of [[18, 62, 12, 9], [52, 82, 14, 10], [8, 92, 10, 8], [160, 88, 12, 9]] as const) hole(ctx, x, y, w, h);
  crackDiag(ctx, 36, 48, 44, 3, 0.35);
  crack(ctx, 70, 34, 20, 6);
  crack(ctx, 180, 62, 30, 9);

  // Doorway with carved lintel
  rect(ctx, 86, 54, 28, 56, '#150f20');
  const gd = ctx.createLinearGradient(0, 54, 0, 110);
  gd.addColorStop(0, 'rgba(60, 30, 80, 0)');
  gd.addColorStop(1, 'rgba(70, 40, 110, 0.5)');
  ctx.fillStyle = gd;
  ctx.fillRect(86, 54, 28, 56);
  rect(ctx, 86, 54, 28, 2, '#07040c');
  blockWall(ctx, 82, 54, 4, 56, 11, 4, 8, 1.3);
  blockWall(ctx, 114, 54, 4, 56, 11, 4, 9, 3.6);
  blockWall(ctx, 78, 44, 44, 10, 10, 44, 12, 1.2, 1.4);
  rect(ctx, 78, 44, 44, 1, ST[0]);
  rect(ctx, 78, 54, 44, 1, ST[6]);
  rect(ctx, 86, 55, 28, 3, 'rgba(0, 0, 0, 0.3)');
  rect(ctx, 84, 108, 32, 2, ST[3]);
  rect(ctx, 84, 108, 32, 1, ST[1]);

  // Narrow window in the right wall
  rect(ctx, 168, 72, 5, 16, '#150f20');
  rect(ctx, 166, 70, 9, 2, ST[1]);
  rect(ctx, 166, 88, 9, 2, ST[3]);

  // Fallen blocks, plants
  chunk(ctx, 126, 98, 16, 12, 51, 2.6);
  chunk(ctx, 140, 102, 11, 8, 52, 3);
  chunk(ctx, 118, 104, 8, 6, 53, 3);
  moss(ctx, 2, 38, 20, 5, 4);
  moss(ctx, 80, 18, 28, 4, 5);
  moss(ctx, 160, 54, 18, 4, 6);
  moss(ctx, 0, 104, 18, 6, 7);
  bush(ctx, 190, 60, 6);
  bush(ctx, 66, 42, 5);
  vine(ctx, 90, 55, 36, 2);
  vine(ctx, 108, 55, 26, 5);
  vine(ctx, 36, 54, 40, 9);
  tuft(ctx, 154, 110, 3);
  tuft(ctx, 122, 110, 4);

  finish(ctx, width, height);
  rune(ctx, 97, 46, 2);
  groundShadow(ctx, 100, height, 100, 4);
  return canvas;
}

/** Stone brazier on a fluted pillar: carved bowl with glowing runes and a roaring, layered fire */
export function createRuinBrazierSprite(): HTMLCanvasElement {
  const width = 50;
  const height = 120;
  const [canvas, ctx] = createCanvas(width, height);

  // Base steps and pedestal
  blockWall(ctx, 8, 110, 34, 10, 10, 17, 3, 2.4, 1.6);
  rect(ctx, 8, 110, 34, 1, ST[0]);
  blockWall(ctx, 11, 103, 28, 7, 7, 14, 4, 1.8, 1.6);
  rect(ctx, 11, 103, 28, 1, ST[0]);
  shaft(ctx, 17, 62, 103, 16, 5, 4);
  roll(ctx, 14, 94, 22, 4);
  roll(ctx, 14, 62, 22, 4);
  roll(ctx, 13, 78, 24, 3);
  crack(ctx, 24, 82, 12, 4);
  moss(ctx, 12, 99, 10, 5, 3);

  // Bowl: curved sides, carved band, heavy rim
  const bowl: Pt[] = [[4, 42], [46, 42], [40, 54], [34, 60], [16, 60], [10, 54]];
  toneFill(ctx, bowl, (x, y) => {
    const t = 0.7 + ((x - 4) / 42) * 3.1;
    return t + (y > 54 ? 0.8 : 0);
  });
  rect(ctx, 8, 47, 34, 5, ST[5]);
  rect(ctx, 8, 47, 34, 1, ST[6]);
  rect(ctx, 8, 52, 34, 1, ST[2]);
  roll(ctx, 2, 39, 46, 5);
  speckleIn(ctx, bowl, 4, 42, 42, 18, 8, [ST[0], ST[5]], 0.07);
  crack(ctx, 33, 52, 7, 8);

  finish(ctx, width, height);
  // Coals, warm light, fire
  fireGlow(ctx, 25, 26, 30, '255, 120, 30', 0.5);
  rect(ctx, 6, 40, 38, 3, '#6a1a10');
  speckle(ctx, 6, 38, 38, 5, 3, ['#ff6a1f', '#ffa12a', '#c9231b', '#ffe05a'], 0.5);
  rect(ctx, 4, 42, 42, 8, 'rgba(255, 130, 40, 0.14)');
  for (let x = 12, k = 0; x < 40; x += 7, k++) rune(ctx, x - 1, 47, k + 2, 1, '#ffb23a', 'rgba(255, 150, 40, 0.18)');
  rect(ctx, 14, 62, 22, 8, 'rgba(255, 140, 50, 0.16)');
  flame(ctx, 25, 41, 30, 34, 7, 2);
  groundShadow(ctx, 25, height, 22, 4);
  return canvas;
}

/** A column lying on its side in two pieces, flutes running along it, with a broken end */
export function createRuinFallenColumnSprite(): HTMLCanvasElement {
  const width = 150;
  const height = 40;
  const [canvas, ctx] = createCanvas(width, height);

  const lying = (x0: number, x1: number, y0: number, y1: number, seed: number): void => {
    const h = y1 - y0;
    for (let y = y0; y < y1; y++) {
      const v = (y - y0) / (h - 1);
      let b = 0.3 + v * 3.9;
      const u = (y - y0) % 5;
      if (u === 0) b += 1.1;
      else if (u === 1) b += 0.4;
      else if (u === 3) b -= 0.5;
      rect(ctx, x0, y, x1 - x0, 1, tone(b));
    }
    speckle(ctx, x0, y0, x1 - x0, h, seed, [ST[0], ST[4], ST[5]], 0.07);
    for (let x = x0; x < x1; x++) {
      if (hash2(x, seed, 3) < 0.22) rect(ctx, x, y0 + 2 + Math.floor(hash2(x, seed, 4) * h * 0.4), 1, 8, 'rgba(60, 40, 40, 0.2)');
    }
  };
  lying(0, 93, 12, 38, 5);
  lying(100, 147, 18, 38, 6);
  for (const x of [30, 62]) {
    rect(ctx, x, 12, 1, 26, 'rgba(36, 24, 34, 0.6)');
    rect(ctx, x + 1, 12, 1, 26, 'rgba(255, 232, 180, 0.18)');
  }
  // Moulded end of the second piece
  for (let y = 16; y < 38; y++) {
    const v = (y - 16) / 21;
    rect(ctx, 136, y, 11, 1, tone(0.2 + v * 4.2));
    rect(ctx, 136, y, 1, 1, ST[0]);
  }
  rect(ctx, 136, 16, 11, 1, ST[1]);
  rect(ctx, 136, 17, 1, 21, 'rgba(36, 24, 34, 0.5)');
  // Broken ends
  cut(ctx, [[0, 11], [9, 11], [5, 17], [10, 22], [4, 28], [9, 33], [4, 38], [0, 39]]);
  for (let y = 13; y < 38; y += 3) px(ctx, 9 + (y % 3), y, ST[0]);
  cut(ctx, [[99, 17], [106, 17], [102, 23], [107, 28], [101, 34], [106, 39], [99, 39]]);
  cut(ctx, [[86, 11], [94, 11], [94, 15], [90, 14]]);
  crack(ctx, 48, 14, 22, 3);
  crackDiag(ctx, 112, 22, 12, 7, 0.5);
  moss(ctx, 20, 9, 30, 4, 2);
  moss(ctx, 70, 10, 18, 3, 3);
  moss(ctx, 110, 15, 20, 3, 4);
  chunk(ctx, 92, 30, 11, 10, 61, 2.6);
  chunk(ctx, 148 - 6, 33, 6, 6, 62, 3);
  chunk(ctx, 52, 36, 8, 4, 63, 2.8);
  tuft(ctx, 14, 40, 1);
  tuft(ctx, 126, 40, 2);

  finish(ctx, width, height);
  groundShadow(ctx, 75, height, 74, 4);
  return canvas;
}

/** Tall faceted standing stone with strata and a column of glowing runes */
export function createRuinMonolithSprite(): HTMLCanvasElement {
  const width = 56;
  const height = 170;
  const [canvas, ctx] = createCanvas(width, height);
  const outline: Pt[] = [[8, 170], [6, 100], [7, 40], [14, 22], [20, 10], [30, 8], [40, 16], [46, 30], [50, 44], [50, 100], [48, 170]];
  const ridge = (y: number): number => 27 + Math.round(Math.sin(y * 0.045) * 3);
  toneFill(ctx, outline, (x, y) => {
    const r = ridge(y);
    let b = x < r ? 0.8 + ((x - 6) / (r - 6)) * 1.7 : 3.5 + ((x - r) / (50 - r)) * 1.7;
    b += (hash2(Math.floor(x / 5), Math.floor(y / 9), 3) - 0.5) * 1.3;
    if (y < 30) b -= 0.5;
    if (y > 150) b += (y - 150) / 20;
    return b;
  });
  speckleIn(ctx, outline, 6, 8, 44, 162, 5, [ST[0], ST[5], ST[4]], 0.08);
  // Strata lines and chips
  for (let y = 20; y < 160; y += 5) {
    if (hash2(y, 4, 2) < 0.35) {
      const sx = 8 + Math.floor(hash2(y, 5, 2) * 12);
      rect(ctx, sx, y, 12 + Math.floor(hash2(y, 6, 2) * 20), 1, 'rgba(40, 28, 36, 0.4)');
    }
  }
  crack(ctx, 38, 70, 50, 4);
  crackDiag(ctx, 14, 120, 24, 5, 0.3);
  hole(ctx, 36, 124, 7, 6);
  cut(ctx, [[19, 8], [25, 8], [21, 14]]);
  moss(ctx, 8, 146, 16, 18, 3);
  moss(ctx, 32, 156, 14, 10, 4);
  moss(ctx, 12, 8, 14, 3, 7);
  vine(ctx, 46, 60, 30, 3);
  chunk(ctx, 0, 162, 9, 8, 71, 2.8);
  chunk(ctx, 47, 163, 9, 7, 72, 3);
  tuft(ctx, 28, 170, 4);
  tuft(ctx, 4, 162, 2);

  finish(ctx, width, height);
  for (let y = 42, k = 0; y < 120; y += 24, k++) {
    rune(ctx, 19, y, k + 1, 2);
    if (y + 22 < 120) rect(ctx, 24, y + 15, 2, 9, 'rgba(44, 246, 255, 0.7)');
  }
  groundShadow(ctx, 28, height, 28, 4);
  return canvas;
}
