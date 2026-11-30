import { canvasChanged } from '../engine/pixiContext';
import type { DrawContext } from '../engine/pixiContext';
/**
 * Loading screen: BEAT RACER title over a pixel-art Miami beach at sunset. A red sports car
 * sits side-on at an angle (bonnet towards you), a woman reclines on the bonnet and a man
 * stands behind the car, with palms, the sea, a city skyline and neon.
 *
 * Drawn crisp at 320x180 (no anti-aliasing: polygons and ellipses are filled scanline by
 * scanline) and scaled up 3x. The still scene is drawn once; the sea shimmer, stars, title
 * glow and loading bar are animated on top each frame.
 */

const W = 320;
const H = 180;
const HORIZON = 100;
const SHORE = 128;
const SUN = { x: 236, y: 72, r: 30 };

type Pt = [number, number];
type G = CanvasRenderingContext2D;
/** The game screen (drawn on the GPU) */
type Screen = DrawContext;

// ---------------------------------------------------------------------------
// Pixel toolkit
// ---------------------------------------------------------------------------

function makeCanvas(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('Could not create a 2D context for the loading screen');
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/** Filled polygon with hard pixel edges (even-odd rule, sampled at pixel centres) */
function poly(g: G, pts: ReadonlyArray<Pt>, colour: string): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of pts) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  g.fillStyle = colour;
  const xs: number[] = [];
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const cy = y + 0.5;
    xs.length = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= cy && y2 > cy) || (y2 <= cy && y1 > cy)) xs.push(x1 + ((cy - y1) / (y2 - y1)) * (x2 - x1));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.round(xs[k]);
      const b = Math.round(xs[k + 1]);
      if (b > a) g.fillRect(a, y, b - a, 1);
    }
  }
}

/** Filled ellipse with hard pixel edges */
function ellipse(g: G, cx: number, cy: number, rx: number, ry: number, colour: string): void {
  g.fillStyle = colour;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const half = rx * Math.sqrt(1 - dy * dy);
    const a = Math.round(cx - half);
    const b = Math.round(cx + half);
    if (b > a) g.fillRect(a, y, b - a, 1);
  }
}

/** A tapered limb or stroke from a to b (widths at each end) */
function limb(g: G, a: Pt, b: Pt, wa: number, wb: number, colour: string): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  poly(
    g,
    [
      [a[0] + (nx * wa) / 2, a[1] + (ny * wa) / 2],
      [b[0] + (nx * wb) / 2, b[1] + (ny * wb) / 2],
      [b[0] - (nx * wb) / 2, b[1] - (ny * wb) / 2],
      [a[0] - (nx * wa) / 2, a[1] - (ny * wa) / 2],
    ],
    colour,
  );
}

/** Dark one-pixel outline around everything drawn on a transparent layer */
function outline(g: G, colour: string): void {
  const { width: w, height: h } = g.canvas;
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const edge: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) edge.push(x, y);
    }
  }
  g.fillStyle = colour;
  for (let i = 0; i < edge.length; i += 2) g.fillRect(edge[i], edge[i + 1], 1, 1);
}

function px(g: G, x: number, y: number, colour: string, w = 1, h = 1): void {
  g.fillStyle = colour;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** 4x4 Bayer matrix for ordered dithering between colour bands */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/**
 * Vertical gradient through colour stops, dithered between neighbouring stops so it reads
 * as pixel art (no smooth blends)
 */
function ditherGradient(g: G, x: number, y: number, w: number, h: number, stops: string[]): void {
  const img = g.getImageData(x, y, w, h);
  const cols = stops.map(rgb);
  for (let j = 0; j < h; j++) {
    const t = (j / Math.max(1, h - 1)) * (cols.length - 1);
    const i0 = Math.min(cols.length - 2, Math.floor(t));
    const f = t - i0;
    for (let i = 0; i < w; i++) {
      const c = f > BAYER[(j % 4) * 4 + (i % 4)] ? cols[i0 + 1] : cols[i0];
      const o = (j * w + i) * 4;
      img.data[o] = c[0];
      img.data[o + 1] = c[1];
      img.data[o + 2] = c[2];
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, x, y);
}

/** Deterministic 0..1 noise */
const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---------------------------------------------------------------------------
// Pixel fonts
// ---------------------------------------------------------------------------

const TITLE_GLYPHS: Record<string, string[]> = {
  B: ['XXXXX.', 'XX..XX', 'XX..XX', 'XXXXX.', 'XX..XX', 'XX..XX', 'XXXXX.'],
  E: ['XXXXXX', 'XX....', 'XX....', 'XXXXX.', 'XX....', 'XX....', 'XXXXXX'],
  A: ['.XXXX.', 'XX..XX', 'XX..XX', 'XXXXXX', 'XX..XX', 'XX..XX', 'XX..XX'],
  T: ['XXXXXX', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..'],
  R: ['XXXXX.', 'XX..XX', 'XX..XX', 'XXXXX.', 'XX.XX.', 'XX..XX', 'XX..XX'],
  C: ['.XXXXX', 'XX....', 'XX....', 'XX....', 'XX....', 'XX....', '.XXXXX'],
};

const SMALL_GLYPHS: Record<string, string[]> = {
  L: ['X..', 'X..', 'X..', 'X..', 'XXX'],
  O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  A: ['XXX', 'X.X', 'XXX', 'X.X', 'X.X'],
  D: ['XX.', 'X.X', 'X.X', 'X.X', 'XX.'],
  I: ['XXX', '.X.', '.X.', '.X.', 'XXX'],
  N: ['X..X', 'XX.X', 'X.XX', 'X..X', 'X..X'],
  G: ['XXX', 'X..', 'X.X', 'X.X', 'XXX'],
  R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
  E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'],
  Y: ['X.X', 'X.X', '.X.', '.X.', '.X.'],
  '.': ['.', '.', '.', '.', 'X'],
  ' ': ['.', '.', '.', '.', '.'],
};

/** Small 5-pixel-high text; returns its width */
function smallText(g: G, text: string, x: number, y: number, colour: string): number {
  let cx = x;
  for (const ch of text) {
    const glyph = SMALL_GLYPHS[ch];
    if (!glyph) continue;
    for (let r = 0; r < glyph.length; r++) {
      for (let c = 0; c < glyph[r].length; c++) if (glyph[r][c] === 'X') px(g, cx + c, y + r, colour);
    }
    cx += glyph[0].length + 1;
  }
  return cx - x - 1;
}

const smallTextWidth = (text: string): number =>
  [...text].reduce((w, ch) => w + (SMALL_GLYPHS[ch]?.[0].length ?? 0) + 1, 0) - 1;

/**
 * BEAT RACER in chunky italic chrome: a dark outline, white-to-cyan upper half, a dark
 * horizon line, and an orange-to-magenta lower half (the classic 80s chrome logo look)
 */
function drawTitle(g: G, x: number, y: number): void {
  const scale = 4;
  const words = 'BEAT RACER';
  // Italic slant in whole blocks so each glyph pixel stays a clean square
  const shear = (py: number): number => 7 - Math.floor(py / scale);
  const cells: Pt[] = [];
  let cx = x;
  for (const ch of words) {
    if (ch === ' ') {
      cx += 12;
      continue;
    }
    const glyph = TITLE_GLYPHS[ch];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 6; c++) {
        if (glyph[r][c] !== 'X') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) cells.push([cx + c * scale + sx, r * scale + sy]);
        }
      }
    }
    cx += 6 * scale + 3;
  }
  const at = ([cxp, py]: Pt): Pt => [cxp + shear(py), y + py];

  // Deep purple drop shadow (pink here reads as extra strokes inside the letter holes),
  // then a dark outline all round
  for (const cell of cells) {
    const [sx, sy] = at(cell);
    px(g, sx + 2, sy + 2, '#3a0a4a', 1, 1);
  }
  for (const cell of cells) {
    const [sx, sy] = at(cell);
    px(g, sx - 1, sy - 1, '#12062a', 3, 3);
  }
  // Chrome fill by height
  const upper = ['#ffffff', '#e8fbff', '#bff4ff', '#7fe6ff', '#4fc8ff', '#2a8fe0'];
  const lower = ['#ffe96b', '#ffb84a', '#ff7a3a', '#ff4a6a', '#e02a85', '#a01a8a'];
  for (const cell of cells) {
    const [sx, sy] = at(cell);
    const py = cell[1];
    let colour: string;
    // The dark "horizon" line sits just above the crossbars of B, E, A and R so they stay readable
    if (py < 10) colour = upper[Math.min(upper.length - 1, Math.floor((py / 10) * upper.length))];
    else if (py < 11) colour = '#1a1050';
    else colour = lower[Math.min(lower.length - 1, Math.floor(((py - 11) / 17) * lower.length))];
    px(g, sx, sy, colour);
  }
  // Star glints on the B and the final R
  for (const [gx, gy] of [
    [x + 2, 1],
    [cx - 10, 1],
  ] as Pt[]) {
    const [sx, sy] = at([gx, gy]);
    px(g, sx, sy - 2, '#ffffff', 1, 5);
    px(g, sx - 2, sy, '#ffffff', 5, 1);
  }
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

function drawSky(g: G): void {
  ditherGradient(g, 0, 0, W, HORIZON, [
    '#0c0424',
    '#1e0a4a',
    '#3b0e6e',
    '#6a1a8a',
    '#a8257f',
    '#e0406e',
    '#ff7a5a',
    '#ffb46a',
  ]);
  // Stars in the dark upper sky
  for (let i = 0; i < 70; i++) {
    const sx = Math.floor(hash(i) * W);
    const sy = Math.floor(hash(i + 100) * 44);
    px(g, sx, sy, hash(i + 200) > 0.8 ? '#ffffff' : '#9a8acb');
  }
}

/** Synthwave sun: banded gradient disc with gaps cut across its lower half */
function drawSun(g: G): void {
  const { x, y, r } = SUN;
  // Glow
  for (let k = 3; k >= 1; k--) ellipse(g, x, y, r + k * 4, r + k * 4, ['', '#ff6a6a', '#f2557a', '#d8487f'][k]);
  const bands = ['#fff6a8', '#ffe46b', '#ffc54a', '#ff9a3a', '#ff7040', '#ff4a5e', '#ff2a85'];
  for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) {
    if (yy >= HORIZON) break;
    const dy = (yy + 0.5 - y) / r;
    if (Math.abs(dy) > 1) continue;
    const t = (dy + 1) / 2;
    // Gaps get thicker towards the bottom
    if (t > 0.5) {
      const local = ((t - 0.5) * 2 * 7) % 1;
      if (local < 0.18 + (t - 0.5) * 0.9) continue;
    }
    const half = r * Math.sqrt(1 - dy * dy);
    px(g, Math.round(x - half), yy, bands[Math.min(bands.length - 1, Math.floor(t * bands.length))], Math.round(half * 2), 1);
  }
}

/** Miami skyline on the horizon: purple towers with lit windows and pink neon tops */
function drawSkyline(g: G): void {
  const towers: Array<[number, number, number]> = [
    [70, 8, 14], [79, 6, 22], [86, 10, 30], [97, 7, 18], [105, 9, 26], [115, 6, 34], [122, 11, 22],
    [134, 7, 16], [142, 9, 28], [152, 6, 12], [159, 8, 20], [168, 7, 10],
  ];
  for (const [tx, tw, th] of towers) {
    const top = HORIZON - th;
    px(g, tx, top, '#3a1660', tw, th);
    px(g, tx + tw - 2, top, '#2a0f48', 2, th);
    px(g, tx, top, th > 24 ? '#2cf6ff' : '#ff4fa3', tw, 1);
    for (let wy = top + 3; wy < HORIZON - 2; wy += 3) {
      for (let wx = tx + 1; wx < tx + tw - 2; wx += 2) {
        if (hash(wx * 7 + wy * 13) > 0.55) px(g, wx, wy, hash(wx + wy) > 0.5 ? '#ffd56b' : '#ff9ad8');
      }
    }
  }
  // Antenna with a red light on the tallest
  px(g, 117, HORIZON - 42, '#3a1660', 1, 8);
  px(g, 117, HORIZON - 43, '#ff2a2a');
}

function drawSea(g: G): void {
  ditherGradient(g, 0, HORIZON, W, SHORE - HORIZON, ['#5a2a8a', '#3a1f78', '#22205e', '#152a5e', '#123a66']);
  // Neon horizon line
  px(g, 0, HORIZON, '#ff6ad5', W, 1);
  // Wave crest lines
  for (let i = 0; i < 40; i++) {
    const wy = HORIZON + 4 + Math.floor(hash(i + 50) * (SHORE - HORIZON - 6));
    const wx = Math.floor(hash(i + 70) * W);
    px(g, wx, wy, '#6a5ab8', 3 + Math.floor(hash(i + 90) * 6), 1);
  }
  // Surf where the sea meets the sand
  for (let x = 0; x < W; x++) {
    const wob = Math.round(Math.sin(x * 0.11) * 1.5 + Math.sin(x * 0.037) * 1.5);
    px(g, x, SHORE - 2 + wob, '#bff4ff', 1, 1);
    px(g, x, SHORE - 1 + wob, '#7fd8e8', 1, 2);
  }
}

function drawSand(g: G): void {
  ditherGradient(g, 0, SHORE + 1, W, H - SHORE - 1, ['#f0b48a', '#e09a7a', '#c97a72', '#a85a6a', '#7a3a5e']);
  // Wet sand strip by the surf
  for (let x = 0; x < W; x++) {
    const wob = Math.round(Math.sin(x * 0.11) * 1.5 + Math.sin(x * 0.037) * 1.5);
    px(g, x, SHORE + 1 + wob, '#c98a8a', 1, 2);
  }
  // Grain
  for (let i = 0; i < 260; i++) {
    px(g, hash(i + 300) * W, SHORE + 4 + hash(i + 400) * (H - SHORE - 4), hash(i + 500) > 0.5 ? '#ffd0a8' : '#9a5a6a');
  }
}

/** Palm silhouette: curved tapering trunk and drooping fronds */
function drawPalm(g: G, base: Pt, top: Pt, bend: number, scale: number, rimSide: -1 | 1): void {
  const dark = '#170a28';
  const mid = '#2a1144';
  const rim = '#ff6a8a';
  const steps = 18;
  let prev: Pt = base;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = base[0] + (top[0] - base[0]) * t + Math.sin(t * Math.PI) * bend;
    const y = base[1] + (top[1] - base[1]) * t;
    const w0 = (7 - 3.5 * ((i - 1) / steps)) * scale;
    const w1 = (7 - 3.5 * t) * scale;
    limb(g, prev, [x, y], w0, w1, i % 2 === 0 ? dark : mid);
    px(g, x + rimSide * (w1 / 2 - 1), y, rim, 1, 2);
    prev = [x, y];
  }
  const crown = prev;
  // Fronds: each a drooping curve of short segments with leaflets hanging off it
  const angles = [-2.8, -2.3, -1.8, -1.25, -0.7, -0.25, 0.3, 2.95];
  for (const a0 of angles) {
    let p: Pt = crown;
    let a = a0;
    const len = (30 + 8 * Math.abs(Math.cos(a0))) * scale;
    const segs = 9;
    for (let s = 0; s < segs; s++) {
      a += Math.cos(a) > 0 ? 0.1 : -0.1; // droop downwards
      const step = len / segs;
      const q: Pt = [p[0] + Math.cos(a) * step, p[1] + Math.sin(a) * step + s * 0.25 * scale];
      limb(g, p, q, 3 * scale * (1 - s / segs) + 1, 3 * scale * (1 - (s + 1) / segs) + 1, dark);
      // Leaflets hanging down from the frond
      const leaf = (7 - s * 0.5) * scale;
      limb(g, q, [q[0] + Math.cos(a + 1.2) * leaf * 0.5, q[1] + leaf * 0.9], 1.6, 1, dark);
      limb(g, q, [q[0] + Math.cos(a - 1.2) * leaf * 0.5, q[1] + leaf * 0.8], 1.6, 1, mid);
      p = q;
    }
  }
  ellipse(g, crown[0], crown[1] + 2, 4 * scale, 3 * scale, dark);
  ellipse(g, crown[0] - 2, crown[1] + 4, 2, 2, '#3a1a20');
  ellipse(g, crown[0] + 2, crown[1] + 5, 2, 2, '#3a1a20');
}

// ---- The car: a red wedge supercar, three-quarter front view, bonnet towards you ----

/** Car corners (see drawCar): front left / right on top, sill line, and the length direction */
const CAR = {
  fl: [34, 139] as Pt,
  fr: [76, 149] as Pt,
  frBottom: [76, 164] as Pt,
  flBottom: [36, 153] as Pt,
  /** Direction along the car (towards the rear) per pixel */
  dir: [1, -0.115] as Pt,
  length: 178,
};
const along = (p: Pt, d: number, up = 0): Pt => [p[0] + CAR.dir[0] * d, p[1] + CAR.dir[1] * d - up];

function drawWheel(g: G, c: Pt): void {
  ellipse(g, c[0], c[1], 9, 11, '#0a0612');
  ellipse(g, c[0], c[1], 8, 10, '#1c1424');
  ellipse(g, c[0] + 0.5, c[1], 5.5, 7, '#c9c4d8');
  ellipse(g, c[0] + 0.5, c[1], 4.5, 6, '#8a8498');
  // Five-spoke star
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    limb(g, [c[0] + 0.5, c[1]], [c[0] + 0.5 + Math.cos(a) * 4.5, c[1] + Math.sin(a) * 6], 2, 1.5, '#e8e4f4');
  }
  ellipse(g, c[0] + 0.5, c[1], 1.5, 2, '#ff2a85');
  // Rim highlight from the sunset
  px(g, c[0] + 4, c[1] - 4, '#ffb46a', 1, 4);
}

function drawCar(g: G): void {
  const { fl, fr, frBottom, flBottom, length } = CAR;
  const rl = along(fl, length);
  const rr = along(fr, length);
  const rrBottom = along(frBottom, length);

  // Far-side rear wheel peeking under the body
  drawWheel(g, [along(fr, 146)[0] - 22, along(frBottom, 146)[1] - 8]);

  // Top surfaces (bonnet and engine deck) and the side
  poly(g, [fl, fr, rr, rl], '#e8243c');
  poly(g, [fr, rr, rrBottom, frBottom], '#c8102c');
  // Lower body in shadow, and the sill
  poly(g, [along(fr, 0, -9), along(fr, length, -9), rrBottom, frBottom], '#8e0a24');
  poly(g, [along(frBottom, 0, 2), along(frBottom, length, 2), rrBottom, frBottom], '#4a0618');
  // Front fascia
  poly(g, [fl, fr, frBottom, flBottom], '#a50e26');
  // Front grille, slats, lamps
  poly(g, [[40, 145], [74, 153], [74, 159], [41, 151]], '#1a0612');
  for (let i = 0; i < 3; i++) limb(g, [41, 146 + i * 2], [74, 154 + i * 2], 1, 1, '#3a1020');
  poly(g, [[37, 141], [44, 143], [44, 145], [37, 143]], '#ffe9b0');
  poly(g, [[68, 148], [75, 150], [75, 152], [68, 150]], '#ffe9b0');
  px(g, 38, 147, '#ffb84a', 3, 2);
  px(g, 71, 155, '#ffb84a', 3, 2);
  // Bonnet: pop-up headlight lids and a sunset highlight
  limb(g, [42, 142], [54, 145], 1.5, 1.5, '#b0142e');
  limb(g, [60, 146.5], [72, 149.5], 1.5, 1.5, '#b0142e');
  poly(g, [[52, 140], [90, 139], [104, 134], [70, 136]], '#ff5a6a');
  limb(g, [66, 141], [98, 135], 1, 1, '#ffd0d8');

  // Wheel arches cut into the side, then the near wheels
  const frontAxle = 30;
  const rearAxle = 142;
  for (const d of [frontAxle, rearAxle]) {
    const top = along(fr, d);
    const bottom = along(frBottom, d);
    ellipse(g, top[0], bottom[1] - 2, 11, 12, '#2a0612');
  }
  for (const d of [frontAxle, rearAxle]) drawWheel(g, [along(fr, d)[0], along(frBottom, d)[1]]);

  // Neon pink sunset reflection along the side, and the door shut line
  limb(g, along(fr, 4, -2), along(fr, length - 4, -2), 1, 1, '#ff6ad5');
  limb(g, along(fr, 58, 0), along(frBottom, 64, 2), 1, 1, '#7a0a20');
  // Side strakes ahead of the rear wheel
  for (let i = 0; i < 5; i++) {
    limb(g, along(fr, 92, -4 - i * 2), along(fr, 128, -4 - i * 2), 1, 1, i % 2 ? '#6a0618' : '#2a0410');
  }
  // Mirror
  poly(g, [along(fr, 64, 4), along(fr, 72, 6), along(fr, 72, 2), along(fr, 64, 1)], '#1a0612');

  // Cabin: windscreen, roof, side glass
  const wsBaseL = along(fl, 64);
  const wsBaseR = along(fr, 62);
  const roofFrontL: Pt = [wsBaseL[0] + 22, wsBaseL[1] - 15];
  const roofFrontR: Pt = [wsBaseR[0] + 18, wsBaseR[1] - 17];
  const roofBackR: Pt = [roofFrontR[0] + 34, roofFrontR[1] - 4];
  const roofBackL: Pt = [roofFrontL[0] + 30, roofFrontL[1] - 4];
  poly(g, [wsBaseL, wsBaseR, roofFrontR, roofFrontL], '#2a7fb8');
  poly(g, [[wsBaseL[0] + 4, wsBaseL[1] - 1], [wsBaseR[0] - 6, wsBaseR[1] - 2], [roofFrontR[0] - 6, roofFrontR[1] + 3], [roofFrontL[0] - 2, roofFrontL[1] + 2]], '#5ac8e8');
  limb(g, [wsBaseL[0] + 10, wsBaseL[1] - 2], [roofFrontL[0] + 4, roofFrontL[1] + 1], 2, 2, '#c8f4ff');
  poly(g, [roofFrontL, roofFrontR, roofBackR, roofBackL], '#e8243c');
  limb(g, roofFrontR, roofBackR, 2, 2, '#9a0a24');
  const glassBack = along(fr, 134);
  poly(g, [[wsBaseR[0] + 2, wsBaseR[1] - 1], [roofFrontR[0] + 1, roofFrontR[1] + 1], [roofBackR[0], roofBackR[1] + 1], glassBack], '#1a2a5a');
  poly(g, [[wsBaseR[0] + 8, wsBaseR[1] - 3], [roofFrontR[0] + 6, roofFrontR[1] + 2], [roofFrontR[0] + 12, roofFrontR[1] + 1], [wsBaseR[0] + 16, wsBaseR[1] - 4]], '#ff7ab8');
  // Rear buttress down to the engine deck
  poly(g, [roofBackL, roofBackR, glassBack, along(fl, 150)], '#d01a34');
  // Engine deck louvres
  for (let i = 0; i < 4; i++) limb(g, along(fl, 150 + i * 6, -2), along(fr, 146 + i * 6, -1), 1, 1, '#8e0a24');
  // Roof highlight
  limb(g, [roofFrontL[0] + 2, roofFrontL[1] + 1], [roofBackL[0] - 2, roofBackL[1] + 1], 1, 1, '#ff8a9a');
}

// ---- The people ----

/** A man in a white Miami jacket and sunglasses, standing behind the car (waist up shows) */
function drawMan(g: G): void {
  const cx = 186;
  const skin = '#d8946a';
  const skinShade = '#a8684e';
  // Jacket body with lapels over a teal tee
  poly(g, [[cx - 10, 99], [cx + 10, 99], [cx + 11, 124], [cx - 11, 124]], '#eeeaff');
  poly(g, [[cx + 3, 99], [cx + 10, 99], [cx + 11, 124], [cx + 5, 124]], '#b8b0d8');
  poly(g, [[cx - 3, 99], [cx + 3, 99], [cx + 1, 114], [cx - 1, 114]], '#2cb8b8');
  limb(g, [cx - 3, 99], [cx - 1, 110], 1, 1, '#c8c0e8');
  limb(g, [cx + 3, 99], [cx + 1, 110], 1, 1, '#9890b8');
  // Arms down with sleeves pushed up, hands in pockets
  limb(g, [cx - 10, 100], [cx - 13, 112], 5, 4, '#e4e0f8');
  limb(g, [cx - 13, 112], [cx - 12, 120], 3, 3, skin);
  limb(g, [cx + 10, 100], [cx + 13, 112], 5, 4, '#b8b0d8');
  limb(g, [cx + 13, 112], [cx + 12, 120], 3, 3, skinShade);
  // Sunset rim light on his right
  limb(g, [cx + 12, 100], [cx + 15, 112], 1, 1, '#ffb46a');
  // Neck and head
  px(g, cx - 2, 95, skin, 4, 4);
  ellipse(g, cx, 90, 4.5, 5.5, skin);
  ellipse(g, cx + 2, 91, 2.5, 4.5, skinShade);
  // Swept-back hair and sunglasses
  ellipse(g, cx, 86, 5, 3, '#2a160e');
  px(g, cx - 5, 86, '#2a160e', 2, 4);
  px(g, cx - 4, 89, '#0a0610', 9, 2);
  px(g, cx - 3, 89, '#5ac8e8', 2, 1);
  px(g, cx + 2, 89, '#5ac8e8', 2, 1);
  px(g, cx - 1, 93, '#7a3a2e', 3, 1);
  px(g, cx + 4, 87, '#ffb46a', 1, 6);
}

/** A woman with big 80s hair in a pink swimsuit, reclining across the bonnet */
function drawWoman(g: G): void {
  const skin = '#f2b48c';
  const shade = '#c98466';
  const suit = '#ff2a85';
  const suitLight = '#ff7ab8';
  const hair = '#ffd56b';
  const hairShade = '#d8a03a';
  // Back leg: straight, along the bonnet to the front corner
  limb(g, [88, 135], [64, 139], 5, 3.5, shade);
  limb(g, [64, 139], [44, 140], 3.5, 2.5, shade);
  px(g, 41, 139, '#ffffff', 4, 2);
  // Front leg: knee raised
  limb(g, [90, 134], [70, 126], 5.5, 4, skin);
  limb(g, [70, 126], [54, 135], 4, 2.5, skin);
  limb(g, [71, 125], [57, 133], 1, 1, '#ffd8b8');
  px(g, 51, 134, '#ffffff', 4, 2);
  // Hips and torso, leaning back against the windscreen
  ellipse(g, 92, 133, 6, 4, suit);
  poly(g, [[88, 133], [96, 135], [108, 122], [102, 119]], suit);
  limb(g, [93, 131], [104, 121], 1, 1, suitLight);
  // Arm resting along the bonnet
  limb(g, [104, 122], [98, 130], 3, 2.5, skin);
  limb(g, [98, 130], [86, 137], 2.5, 2, shade);
  // Shoulders, neck and the arm raised behind her head
  ellipse(g, 105, 120, 4, 3, skin);
  limb(g, [107, 119], [114, 109], 3, 2.5, skin);
  limb(g, [114, 109], [107, 106], 2.5, 2, skin);
  // Big hair, then the face (turned towards you)
  ellipse(g, 106, 113, 7, 6.5, hair);
  poly(g, [[100, 112], [104, 112], [102, 122], [97, 120]], hair);
  ellipse(g, 109, 112, 3, 4, hairShade);
  ellipse(g, 104, 114, 3.5, 4, skin);
  px(g, 102, 113, '#2a1430', 2, 1);
  px(g, 105, 113, '#2a1430', 2, 1);
  px(g, 103, 116, '#e0306a', 3, 1);
  // Hair highlights catching the sunset
  px(g, 103, 107, '#fff6c8', 4, 1);
  px(g, 101, 109, '#fff6c8', 2, 1);
  px(g, 110, 108, '#ffb46a', 2, 3);
}

/** Thin neon frame around the picture */
function drawFrame(g: G): void {
  px(g, 2, 2, '#2cf6ff', W - 4, 1);
  px(g, 2, H - 3, '#2cf6ff', W - 4, 1);
  px(g, 2, 2, '#2cf6ff', 1, H - 4);
  px(g, W - 3, 2, '#2cf6ff', 1, H - 4);
  // Pink corner brackets
  for (const [cx, cy, sx, sy] of [
    [4, 4, 1, 1],
    [W - 5, 4, -1, 1],
    [4, H - 5, 1, -1],
    [W - 5, H - 5, -1, -1],
  ]) {
    for (let i = 0; i < 10; i++) {
      px(g, cx + sx * i, cy, '#ff2a85');
      px(g, cx, cy + sy * i, '#ff2a85');
    }
  }
}

function drawScene(): HTMLCanvasElement {
  const [c, g] = makeCanvas(W, H);
  drawSky(g);
  drawSun(g);
  drawSkyline(g);
  drawSea(g);
  drawSand(g);
  // Shadow under the car
  ellipse(g, 150, 160, 120, 10, '#6a3050');
  ellipse(g, 140, 162, 100, 7, '#4a2042');
  // Car and people on their own layer so they get a crisp dark outline
  const [layer, lg] = makeCanvas(W, H);
  drawMan(lg);
  drawCar(lg);
  drawWoman(lg);
  outline(lg, '#12041c');
  g.drawImage(layer, 0, 0);
  // Big framing palms
  drawPalm(g, [10, H + 4], [36, 50], 10, 1, 1);
  drawPalm(g, [316, H + 4], [292, 58], -8, 0.95, -1);
  drawTitle(g, 26, 8);
  drawFrame(g);
  return c;
}

// ---------------------------------------------------------------------------
// Animation and control
// ---------------------------------------------------------------------------

let scene: HTMLCanvasElement | null = null;
let frameCanvas: [HTMLCanvasElement, G] | null = null;

/** Draws one frame of the loading screen over the whole 960x540 game screen */
export function drawLoadingScreen(ctx: Screen, progress: number, time: number, fade = 1): void {
  scene ??= drawScene();
  frameCanvas ??= makeCanvas(W, H);
  const [fc, g] = frameCanvas;
  g.drawImage(scene, 0, 0);

  // Sun reflection on the sea: broken bands that shimmer
  for (let y = HORIZON + 1; y < SHORE - 3; y += 2) {
    const t = (y - HORIZON) / (SHORE - HORIZON);
    const half = SUN.r * (0.9 - t * 0.5);
    for (let k = 0; k < 4; k++) {
      const seed = y * 7 + k * 31;
      const off = Math.sin(time * 2.2 + seed) * 3;
      const x = SUN.x - half + hash(seed) * half * 2 + off;
      const len = 2 + Math.floor(hash(seed + 5) * 6 * (1 - t));
      px(g, x, y, k % 2 ? '#ffe46b' : '#ff7a8a', len, 1);
    }
  }
  // Twinkling stars
  for (let i = 0; i < 6; i++) {
    const tw = Math.sin(time * 3 + i * 1.7);
    if (tw < 0.6) continue;
    const sx = Math.floor(hash(i + 900) * W);
    const sy = 4 + Math.floor(hash(i + 950) * 36);
    px(g, sx, sy, '#ffffff');
    px(g, sx - 1, sy, '#9a8acb');
    px(g, sx + 1, sy, '#9a8acb');
    px(g, sx, sy - 1, '#9a8acb');
    px(g, sx, sy + 1, '#9a8acb');
  }
  // Glint sweeping along the car's bonnet
  const glint = ((time * 0.6) % 1.6) - 0.3;
  if (glint > 0 && glint < 1) {
    const gx = 50 + glint * 50;
    const gy = 141 - glint * 7;
    px(g, gx, gy - 2, '#ffffff', 1, 5);
    px(g, gx - 2, gy, '#ffffff', 5, 1);
  }

  // Loading bar, bottom right
  const label = progress >= 1 ? 'READY' : `LOADING${'.'.repeat(Math.max(0, Math.floor(time * 3) % 4))}`;
  const barX = 236;
  const barW = 70;
  const textY = 158;
  if (progress >= 1 || Math.floor(time * 2.5) % 4 !== 3) {
    smallText(g, label, barX + (barW - smallTextWidth('LOADING...')) / 2, textY, '#2cf6ff');
  }
  px(g, barX - 1, 166, '#2cf6ff', barW + 2, 1);
  px(g, barX - 1, 172, '#2cf6ff', barW + 2, 1);
  px(g, barX - 1, 166, '#2cf6ff', 1, 7);
  px(g, barX + barW, 166, '#2cf6ff', 1, 7);
  px(g, barX, 167, '#12062a', barW, 5);
  const fill = Math.round(barW * Math.min(1, Math.max(0, progress)));
  for (let i = 0; i < fill; i += 3) px(g, barX + i, 168, i / barW < 0.5 ? '#ff2a85' : '#ff7ab8', Math.min(2, fill - i), 3);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 960, 540);
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  canvasChanged(fc);
  ctx.drawImage(fc, 0, 0, 960, 540);
  ctx.restore();
}

/** How long the loading screen stays up at least, and its fade out (seconds) */
const MIN_SHOW = 2.2;
const FADE_OUT = 0.45;

/**
 * Shows the loading screen until `finish` is called and the minimum time has passed, then
 * fades it out. `setProgress` moves the bar (it eases towards the value).
 */
export function startLoadingScreen(ctx: Screen): { setProgress: (p: number) => void; finish: () => Promise<void> } {
  const start = performance.now();
  let target = 0;
  let shown = 0;
  let done: (() => void) | null = null;
  let finishedAt: number | null = null;
  let last = start;

  const frame = (now: number): void => {
    // A frame's timestamp can be slightly earlier than the performance.now() taken when the
    // screen started, so never let the clock go below zero
    const t = Math.max(0, (now - start) / 1000);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    // The bar never fills faster than the minimum show time allows
    const cap = Math.min(target, t / MIN_SHOW);
    shown += (cap - shown) * Math.min(1, dt * 6);
    let fade = 1;
    if (finishedAt === null && target >= 1 && t >= MIN_SHOW && shown > 0.98) finishedAt = now;
    if (finishedAt !== null) fade = 1 - (now - finishedAt) / 1000 / FADE_OUT;
    drawLoadingScreen(ctx, shown, t, fade);
    if (fade <= 0 && done) {
      done();
      return;
    }
    requestAnimationFrame(frame);
  };
  drawLoadingScreen(ctx, 0, 0);
  requestAnimationFrame(frame);

  return {
    setProgress: (p) => {
      target = Math.max(target, p);
    },
    finish: () =>
      new Promise<void>((resolve) => {
        target = 1;
        done = resolve;
      }),
  };
}
