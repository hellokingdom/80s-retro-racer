/**
 * Lake District roadside sprites (Patterdale and Kirkstone Pass): dry-stone walls, post and
 * rail fences, crags with heather, a waterfall tumbling into a pool, distant fells with scree
 * and a summit cairn, the Kirkstone Pass Inn, Herdwick sheep and bracken.
 *
 * Same visual language as the other props (see sprites/ruins.ts, whose helpers these share):
 * light from the upper left, a dark outline and lit rims, shadows leaning purple. The stone is
 * Lakeland slate (cool blue-grey, yellow lichen, moss), with heather and warm lit windows for
 * the neon touch. Deterministic and drawn once at startup.
 */
import { createCanvas, fillLeafClump, fillPoly, hash2 } from '../spriteKit';
import { cut, finish, fireGlow, groundShadow, px, rect, speckle, speckleIn, type Ctx, type Pt } from './ruins';

/** Slate from sunlit (0) to deep shadow (6), leaning purple in the shade */
const SL = ['#dfe3ea', '#b9c0cf', '#939cb2', '#707a92', '#545b75', '#3b3f58', '#272a3d'] as const;
const LICHEN = ['#c9c46a', '#e8e08a', '#9fae54'] as const;
const MOSS = ['#264d27', '#3f6e34', '#5f9a43', '#8cc45a'] as const;
const GRASS = ['#24502c', '#3a7038', '#5b9447', '#8bbf5e'] as const;
const BRACKEN = ['#6e3418', '#a8542a', '#d9803e', '#f2ad5e'] as const;
const HEATHER = ['#5a2a6e', '#8f3f9a', '#c46bd0', '#ff7ae0'] as const;
const WOOD = ['#3a2a22', '#5e4636', '#86684e', '#a98a68', '#cbb08a'] as const;
const FOAM = ['#ffffff', '#dff6ff', '#a8dcf2', '#6fb4d8', '#3f7fae'] as const;

function slate(t: number): string {
  return SL[Math.max(0, Math.min(6, Math.round(t)))];
}

/** Fills a polygon row by row from a tone function on the slate scale */
function slateFill(ctx: Ctx, pts: ReadonlyArray<Pt>, toneAt: (x: number, y: number) => number): void {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  ctx.save();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  for (let y = Math.floor(y0); y < y1; y++) {
    for (let x = Math.floor(x0); x <= x1; x++) px(ctx, x, y, slate(toneAt(x, y)));
  }
  ctx.restore();
}

/** One rough stone: a lumpy polygon, lit top-left, with a dark lower edge */
function stone(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number, t0: number): void {
  const j = (k: number): number => (hash2(k, seed, 3) - 0.5) * 2;
  const pts: Pt[] = [
    [x + 1 + j(1), y + j(2) * 0.5],
    [x + w - 1 + j(3), y + j(4) * 0.5],
    [x + w + j(5) * 0.5, y + h * 0.6],
    [x + w - 1 + j(6), y + h],
    [x + 1 + j(7), y + h],
    [x + j(8) * 0.5, y + h * 0.5],
  ];
  fillPoly(ctx, pts, slate(t0));
  rect(ctx, x + 1, y, Math.max(1, w - 2), 1, slate(t0 - 1.2));
  rect(ctx, x, y + 1, 1, Math.max(1, h - 2), slate(t0 - 0.8));
  rect(ctx, x + 1, y + h - 1, Math.max(1, w - 2), 1, slate(t0 + 1.4));
  if (hash2(seed, 9, 4) < 0.45) speckle(ctx, x + 1, y + 1, w - 2, Math.max(1, Math.round(h / 2)), seed, [LICHEN[0], LICHEN[1]], 0.18);
  if (hash2(seed, 10, 4) < 0.3) speckle(ctx, x + 1, y + h - 3, w - 2, 2, seed + 1, [MOSS[1], MOSS[2]], 0.4);
}

/** Tufts of grass along a base line */
function grassFringe(ctx: Ctx, x0: number, x1: number, base: number, seed: number, tall = 4): void {
  for (let x = x0; x < x1; x++) {
    const h = 1 + Math.floor(hash2(x, seed, 1) * tall);
    for (let k = 0; k < h; k++) px(ctx, x, base - k - 1, k === h - 1 ? GRASS[3] : GRASS[1 + (x % 2)]);
  }
}

/** A clump of heather: dark stems, purple bells, a few bright pink ones */
function heather(ctx: Ctx, cx: number, base: number, r: number, seed: number): void {
  for (let i = -r; i <= r; i++) {
    const h = Math.round((r - Math.abs(i) * 0.6) * (0.7 + hash2(i, seed, 2) * 0.5));
    for (let k = 0; k < h; k++) {
      const n = hash2(i, k, seed);
      px(ctx, cx + i, base - k - 1, k < 2 ? MOSS[0] : n < 0.15 ? HEATHER[3] : n < 0.5 ? HEATHER[2] : HEATHER[1]);
    }
  }
}

// ---------------------------------------------------------------------------

/**
 * Dry-stone wall: rough slate stones laid in courses with no mortar, a row of upright coping
 * stones along the top, lichen and moss, grass at the foot. Repeated along the verge it reads
 * as a wall running beside the road.
 */
export function createDrystoneWallSprite(): HTMLCanvasElement {
  const width = 76;
  const height = 40;
  const [canvas, ctx] = createCanvas(width, height);
  const top = 12;
  const base = 40;
  rect(ctx, 0, top + 2, width, base - top - 2, SL[5]); // dark gaps behind the stones
  let y = base - 7;
  let row = 0;
  while (y > top + 3) {
    let x = -Math.floor(hash2(row, 1, 91) * 8);
    let i = 0;
    while (x < width) {
      const w = 7 + Math.floor(hash2(i, row, 92) * 9);
      const h = 4 + Math.floor(hash2(i, row, 93) * 3);
      stone(ctx, x, y + (6 - h), w, h, row * 31 + i, 1.4 + hash2(i, row, 94) * 1.8 + (x > width * 0.6 ? 0.5 : 0));
      x += w + 1;
      i++;
    }
    y -= 6;
    row++;
  }
  // Coping: upright stones along the top
  for (let x = 0; x < width; x += 4) {
    const h = 6 + Math.floor(hash2(x, 3, 95) * 4);
    const t = 1.2 + hash2(x, 4, 95) * 1.6;
    rect(ctx, x, top + 9 - h, 3, h, slate(t));
    rect(ctx, x, top + 9 - h, 3, 1, slate(t - 1.2));
    rect(ctx, x + 2, top + 10 - h, 1, h - 1, slate(t + 1.2));
  }
  grassFringe(ctx, 0, width, base, 96, 5);
  finish(ctx, width, height);
  groundShadow(ctx, 38, height, 38, 3);
  return canvas;
}

/** Post and rail fence: weathered silver-brown posts, three rails, a little moss */
export function createWoodenFenceSprite(): HTMLCanvasElement {
  const width = 76;
  const height = 42;
  const [canvas, ctx] = createCanvas(width, height);
  const posts = [4, 38, 70];
  // Rails, sagging slightly between posts
  for (const ry of [12, 21, 30]) {
    for (let x = 2; x < 74; x++) {
      const between = Math.min(...posts.map((p) => Math.abs(x - p)));
      const sag = Math.round(Math.min(1.5, between / 12));
      const y = ry + sag;
      rect(ctx, x, y, 1, 3, WOOD[2]);
      px(ctx, x, y, WOOD[4]);
      px(ctx, x, y + 2, WOOD[1]);
      if (hash2(x, ry, 97) < 0.08) px(ctx, x, y + 1, WOOD[1]); // grain knot
    }
  }
  for (const x of posts) {
    rect(ctx, x - 2, 6, 5, 36, WOOD[2]);
    rect(ctx, x - 2, 6, 1, 36, WOOD[4]);
    rect(ctx, x + 2, 6, 1, 36, WOOD[1]);
    rect(ctx, x - 2, 6, 5, 1, WOOD[3]);
    for (let yy = 10; yy < 40; yy += 7) px(ctx, x, yy, WOOD[1]);
    speckle(ctx, x - 2, 30, 5, 10, x, [MOSS[1], MOSS[2]], 0.3);
  }
  grassFringe(ctx, 0, width, height, 98, 6);
  finish(ctx, width, height);
  groundShadow(ctx, 38, height, 36, 3);
  return canvas;
}

/**
 * Crag: a rocky outcrop of layered slate slabs with cracks and ledges, yellow lichen, moss
 * on the shelves and heather round its foot.
 */
export function createCragSprite(): HTMLCanvasElement {
  const width = 130;
  const height = 96;
  const [canvas, ctx] = createCanvas(width, height);
  const outline: Pt[] = [[4, 96], [10, 62], [26, 40], [40, 30], [58, 12], [74, 18], [88, 8], [104, 30], [118, 48], [126, 96]];
  slateFill(ctx, outline, (x, y) => {
    const layer = Math.floor((y + x * 0.25) / 9);
    const lit = x < 70 ? 1.2 + (x / 70) * 1.2 : 2.8 + ((x - 70) / 56) * 1.6;
    return lit + (hash2(layer, Math.floor(x / 14), 101) - 0.5) * 1.4 + ((y + Math.round(x * 0.25)) % 9 === 0 ? 1.6 : 0);
  });
  // Vertical joints and cracks
  for (const [x, y0, len] of [[34, 46, 30], [62, 20, 40], [90, 24, 34], [108, 50, 30]] as const) {
    for (let k = 0; k < len; k++) {
      const xx = x + Math.round(Math.sin(k / 4 + x) * 1.5);
      px(ctx, xx, y0 + k, SL[6]);
      px(ctx, xx - 1, y0 + k, SL[1]);
    }
  }
  speckleIn(ctx, outline, 0, 0, 130, 96, 102, [LICHEN[0], LICHEN[1], LICHEN[2]], 0.04);
  // Moss on the ledges
  for (const [x, y, w] of [[28, 48, 14], [56, 26, 12], [84, 36, 16], [98, 58, 14]] as const) {
    for (let i = 0; i < w; i++) rect(ctx, x + i, y + Math.round(Math.sin(i) * 0.6), 1, 2, MOSS[1 + (i % 3)]);
  }
  for (let x = 6; x < 124; x += 9) heather(ctx, x, 96, 4, x);
  grassFringe(ctx, 2, 128, 96, 103, 4);
  finish(ctx, width, height);
  groundShadow(ctx, 65, height, 62, 4);
  return canvas;
}

/**
 * Waterfall (after Aira Force): white water tumbling down a dark mossy crag in two drops
 * into a pool, foam and spray at the foot, ferns and a rowan on the rocks.
 */
export function createWaterfallSprite(): HTMLCanvasElement {
  const width = 140;
  const height = 176;
  const [canvas, ctx] = createCanvas(width, height);

  // The crag either side of the cleft
  const leftRock: Pt[] = [[0, 176], [2, 60], [20, 20], [44, 8], [58, 14], [60, 140], [40, 176]];
  const rightRock: Pt[] = [[140, 176], [138, 70], [120, 26], [96, 10], [80, 18], [80, 140], [100, 176]];
  slateFill(ctx, leftRock, (x, y) => 2.2 + (x / 60) * 1.4 + (hash2(Math.floor((y + x * 0.4) / 9), Math.floor(x / 15), 111) - 0.5) * 1.6 + ((y + Math.round(x * 0.4)) % 11 === 0 ? 1.4 : 0));
  slateFill(ctx, rightRock, (x, y) => 3.2 + ((x - 80) / 60) * 1.2 + (hash2(Math.floor((y - x * 0.4) / 9), Math.floor(x / 15), 112) - 0.5) * 1.4 + ((y + 200 - Math.round(x * 0.4)) % 11 === 0 ? 1.2 : 0));
  for (const rock of [leftRock, rightRock]) {
    speckleIn(ctx, rock, 0, 0, 140, 176, 113, [MOSS[1], MOSS[2], MOSS[0]], 0.1);
    speckleIn(ctx, rock, 0, 0, 140, 176, 114, [LICHEN[0]], 0.03);
  }
  // The cleft behind the fall
  fillPoly(ctx, [[58, 14], [80, 18], [80, 140], [60, 140]], SL[6]);

  // Upper drop: a narrow ribbon, then a ledge, then the main fall widening as it drops
  const fall = (x0: number, x1: number, y0: number, y1: number, widen: number, seed: number): void => {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      const l = Math.round(x0 - widen * t);
      const r = Math.round(x1 + widen * t);
      for (let x = l; x <= r; x++) {
        const u = (x - l) / Math.max(1, r - l);
        const streak = hash2(x, Math.floor((y + x * 3) / 5), seed);
        const c = u < 0.15 || u > 0.85 ? FOAM[2] : streak < 0.25 ? FOAM[2] : streak < 0.7 ? FOAM[1] : FOAM[0];
        px(ctx, x, y, c);
      }
      if (y % 6 === 0) rect(ctx, l, y, r - l, 1, FOAM[3]);
    }
  };
  fall(66, 72, 14, 58, 2, 115);
  // Ledge splash
  for (let x = 58; x < 84; x++) px(ctx, x, 58 + Math.round(Math.sin(x) * 1), FOAM[0]);
  fall(62, 76, 60, 146, 8, 116);

  // Pool: dark water, ripples, foam round the plunge
  fillPoly(ctx, [[30, 176], [44, 146], [96, 146], [112, 176]], FOAM[4]);
  for (let y = 150; y < 176; y += 4) rect(ctx, 40 + (y % 8), y, 60, 1, FOAM[3]);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r = 10 + hash2(i, 1, 117) * 14;
    px(ctx, Math.round(70 + Math.cos(a) * r * 1.3), Math.round(150 + Math.sin(a) * r * 0.35), i % 3 ? FOAM[0] : FOAM[1]);
  }
  rect(ctx, 52, 144, 36, 5, FOAM[0]);
  // Ferns on the rocks and a rowan with red berries clinging to the crag
  for (const [x, y] of [[14, 120], [26, 96], [110, 110], [124, 140], [8, 160]] as const) {
    for (let k = -4; k <= 4; k++) {
      for (let r = 0; r < 7; r++) px(ctx, x + Math.round(Math.sin(k * 0.35) * r), y - Math.round(Math.cos(k * 0.35) * r * 0.7), r > 4 ? GRASS[3] : GRASS[2]);
    }
  }
  rect(ctx, 104, 30, 2, 22, WOOD[1]);
  fillLeafClump(ctx, 108, 26, 10, MOSS[1]);
  fillLeafClump(ctx, 106, 24, 7, MOSS[2]);
  for (const [bx, by] of [[102, 30], [112, 24], [108, 32], [114, 30]] as const) rect(ctx, bx, by, 2, 2, '#e0302a');

  finish(ctx, width, height);
  // Spray and a cool shimmer where the water lands
  fireGlow(ctx, 70, 146, 30, '220, 246, 255', 0.4);
  fireGlow(ctx, 70, 146, 18, '44, 246, 255', 0.2);
  for (let i = 0; i < 24; i++) px(ctx, 50 + Math.floor(hash2(i, 2, 118) * 40), 130 + Math.floor(hash2(i, 3, 118) * 14), 'rgba(255, 255, 255, 0.8)');
  groundShadow(ctx, 70, height, 66, 4);
  return canvas;
}

/**
 * A fell on the skyline: a big rounded mountain with a craggy summit and cairn, scree fans
 * running down, bracken-brown lower slopes and a zigzag path. Sunlit left, purple shade right.
 */
export function createFellSprite(): HTMLCanvasElement {
  const width = 320;
  const height = 150;
  const [canvas, ctx] = createCanvas(width, height);
  // Ridge line: a main summit with a shoulder and a lower top
  const ridge = (x: number): number => {
    const a = 34 + Math.pow(Math.abs(x - 120) / 120, 1.7) * 90;
    const b = 70 + Math.pow(Math.abs(x - 250) / 70, 2) * 60;
    return Math.min(a, b, 150) + Math.sin(x / 6) * 1.5;
  };
  // Slopes facing left catch the light, slopes facing right are in shade (smoothly)
  const lightAt = (x: number): number => Math.max(0, Math.min(1, 0.55 - (ridge(x + 4) - ridge(x - 4)) * 0.09));
  const mix = (a: readonly string[], b: readonly string[], lit: number, n: number): string => (n < lit ? a : b)[Math.floor(n * 7) % a.length];
  const FELL_LIT = ['#7d8a6a', '#6f7d5e', '#8a9673'];
  const FELL_SHADE = ['#4a5450', '#53605a', '#424a4a'];
  const BRACKEN_LIT = [BRACKEN[2], BRACKEN[1], '#c76c34'];
  const BRACKEN_SHADE = ['#5a3a30', '#4e3430', '#6a4232'];
  const GRASS_LIT = [GRASS[2], GRASS[1], '#4f8a44'];
  const GRASS_SHADE = ['#1f3f2a', '#24462e', '#1a3826'];
  for (let x = 0; x < width; x++) {
    const top = Math.round(ridge(x));
    if (top >= height) continue;
    const lit = lightAt(x);
    // Vegetation by altitude, with ragged, wavy edges between the bands
    const bracketLine = 74 + Math.sin(x / 23) * 9 + Math.sin(x / 7 + 2) * 3;
    const grassLine = 110 + Math.sin(x / 17 + 1) * 8 + Math.sin(x / 5) * 2;
    for (let y = top; y < height; y++) {
      const n = hash2(x >> 1, y >> 1, 122);
      const edge = (line: number): boolean => y > line + (hash2(x, y, 127) - 0.5) * 8;
      let c: string;
      if (y - top < 3 && Math.abs(x - 120) < 34) c = slate(1.6 + (1 - lit) * 3 + n);
      else if (edge(grassLine)) c = mix(GRASS_LIT, GRASS_SHADE, lit, n);
      else if (edge(bracketLine)) c = mix(BRACKEN_LIT, BRACKEN_SHADE, lit, n);
      else c = mix(FELL_LIT, FELL_SHADE, lit, n);
      px(ctx, x, y, c);
    }
    if (lit > 0.5) px(ctx, x, top, '#b4c09c');
  }
  // Scree: pale streaks running down from the summit crags
  for (let k = 0; k < 26; k++) {
    let sx = 96 + hash2(k, 1, 125) * 50;
    const len = 18 + hash2(k, 2, 125) * 26;
    const drift = (sx - 120) * 0.02;
    for (let y = 42; y < 42 + len; y++) {
      sx += drift;
      if (hash2(k, y, 126) < 0.75) px(ctx, Math.round(sx), y, slate(1.8 + hash2(k, y, 128) * 2 + (sx > 125 ? 1.2 : 0)));
    }
  }
  // Summit crags and cairn
  for (const [x, y] of [[106, 40], [116, 36], [128, 38], [138, 44]] as const) {
    rect(ctx, x, y, 6, 5, SL[3]);
    rect(ctx, x, y, 6, 1, SL[1]);
  }
  rect(ctx, 118, 26, 4, 8, SL[2]);
  rect(ctx, 117, 30, 6, 4, SL[3]);
  rect(ctx, 118, 26, 2, 8, SL[1]);
  // Zigzag path up the fellside
  let pathX = 60;
  for (let y = 140; y > 62; y -= 1) {
    pathX += Math.floor(y / 14) % 2 === 0 ? 1 : -1;
    if (y >= ridge(pathX) + 2) px(ctx, pathX, y, '#c9b48a');
  }
  // A ghyll (stream) running down the shaded side
  for (let y = 84; y < 150; y++) {
    const gx = 196 + Math.round(Math.sin(y / 7) * 3);
    if (y > ridge(gx) + 3) px(ctx, gx, y, FOAM[2]);
  }
  // Distance haze, a little purple, as in the backdrop
  rect(ctx, 0, 0, width, height, 'rgba(90, 70, 140, 0.14)');
  finish(ctx, width, height);
  return canvas;
}

/**
 * The Kirkstone Pass Inn: a long two-storey slate inn with a porch, chimneys smoking, a
 * painted name board, a hanging pub sign with a foaming pint, and warm lit windows.
 */
export function createKirkstoneInnSprite(): HTMLCanvasElement {
  const width = 200;
  const height = 132;
  const [canvas, ctx] = createCanvas(width, height);
  const wallTop = 50;
  const base = 132;

  // Rubble-stone walls
  rect(ctx, 6, wallTop, 188, base - wallTop, SL[5]);
  for (let y = wallTop; y < base - 2; y += 5) {
    let x = 6 - Math.floor(hash2(y, 1, 131) * 6);
    let i = 0;
    while (x < 194) {
      const w = 6 + Math.floor(hash2(i, y, 132) * 8);
      stone(ctx, Math.max(6, x), y, Math.min(w, 194 - Math.max(6, x)), 5, y * 7 + i, 1.4 + hash2(i, y, 133) * 1.4 + (x > 130 ? 0.8 : 0));
      x += w + 1;
      i++;
    }
  }
  // Slate roof with a ridge and two chimneys
  fillPoly(ctx, [[0, wallTop + 2], [24, 22], [176, 22], [200, wallTop + 2]], SL[4]);
  for (let y = 24; y < wallTop; y += 3) rect(ctx, 24 - Math.round((y - 22) * 0.85), y, 152 + Math.round((y - 22) * 1.7), 1, SL[5]);
  rect(ctx, 24, 22, 152, 2, SL[2]);
  rect(ctx, 0, wallTop, 200, 3, SL[6]);
  for (const cx of [40, 160]) {
    rect(ctx, cx - 6, 8, 12, 16, SL[3]);
    rect(ctx, cx - 6, 8, 12, 2, SL[1]);
    rect(ctx, cx - 4, 4, 3, 4, '#a0502a');
    rect(ctx, cx + 1, 4, 3, 4, '#a0502a');
  }
  // Painted name board on the front wall
  rect(ctx, 48, 56, 104, 12, '#f2ecd8');
  rect(ctx, 48, 56, 104, 1, '#ffffff');
  rect(ctx, 48, 67, 104, 1, '#bfb69a');
  const LETTERS: Record<string, string[]> = {
    K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], I: ['###', '.#.', '.#.', '.#.', '###'],
    R: ['###.', '#..#', '###.', '#.#.', '#..#'], S: ['.###', '#...', '.##.', '...#', '###.'],
    T: ['###', '.#.', '.#.', '.#.', '.#.'], O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
    N: ['#..#', '##.#', '#.##', '#..#', '#..#'], E: ['###', '#..', '##.', '#..', '###'],
    ' ': ['..', '..', '..', '..', '..'],
  };
  let lx = 54;
  for (const ch of 'KIRKSTONE INN') {
    const g = LETTERS[ch];
    g.forEach((row, ry) => [...row].forEach((c, rx) => c === '#' && px(ctx, lx + rx, 60 + ry, '#2a2238')));
    lx += g[0].length + 1;
  }
  // Windows: lit warm, small panes; a porch with the door open
  const windows: Array<[number, number]> = [[16, 76], [40, 76], [144, 76], [168, 76], [16, 104], [40, 104], [144, 104], [168, 104]];
  for (const [x, y] of windows) {
    rect(ctx, x - 1, y - 1, 16, 14, SL[1]);
    rect(ctx, x, y, 14, 12, '#ffb45a');
    rect(ctx, x, y, 14, 4, '#ffd98a');
    rect(ctx, x + 6, y, 2, 12, '#5a3a2a');
    rect(ctx, x, y + 5, 14, 2, '#5a3a2a');
  }
  fillPoly(ctx, [[76, 98], [100, 84], [124, 98]], SL[4]);
  rect(ctx, 80, 98, 40, base - 98, SL[3]);
  rect(ctx, 80, 98, 40, 1, SL[1]);
  rect(ctx, 90, 104, 20, base - 104, '#2a1a14');
  rect(ctx, 92, 106, 16, base - 106, '#ffb45a');
  rect(ctx, 92, 106, 16, 6, '#ffd98a');
  // Hanging sign: a pint of ale
  rect(ctx, 130, 70, 2, 14, '#2a1a14');
  rect(ctx, 130, 70, 14, 2, '#2a1a14');
  rect(ctx, 134, 74, 14, 18, '#1f3a2a');
  rect(ctx, 134, 74, 14, 1, GRASS[3]);
  rect(ctx, 138, 79, 6, 10, '#d98a2a');
  rect(ctx, 138, 77, 6, 3, '#fff6e0');
  rect(ctx, 144, 81, 2, 5, '#d98a2a');
  // Benches outside and a dry-stone wall running off
  rect(ctx, 14, 124, 24, 3, WOOD[2]);
  rect(ctx, 162, 124, 24, 3, WOOD[2]);
  grassFringe(ctx, 0, 200, base, 134, 3);
  cut(ctx, [[0, 0], [1, 0], [0, 1]]);

  finish(ctx, width, height);
  // Warm glow from the windows and door, and chimney smoke
  for (const [x, y] of windows) fireGlow(ctx, x + 7, y + 6, 14, '255, 170, 80', 0.22);
  fireGlow(ctx, 100, 116, 20, '255, 170, 80', 0.3);
  for (const cx of [40, 160]) {
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = `rgba(220, 215, 235, ${0.35 - k * 0.05})`;
      ctx.fillRect(cx - 3 + k * 2, 0 + 2 - k, 5, 3);
    }
  }
  groundShadow(ctx, 100, height, 98, 4);
  return canvas;
}

/** A Herdwick sheep: grey-brown fleece, white face and legs */
export function createHerdwickSprite(): HTMLCanvasElement {
  const width = 40;
  const height = 28;
  const [canvas, ctx] = createCanvas(width, height);
  const FLEECE = ['#d8d2cc', '#a8a09a', '#7a726e', '#55504e'] as const;
  for (const x of [10, 14, 26, 30]) rect(ctx, x, 19, 3, 9, '#e8e4e0');
  for (let y = 6; y < 22; y++) {
    const half = Math.round(13 * Math.sqrt(Math.max(0, 1 - ((y - 14) / 9) ** 2)));
    for (let x = 20 - half; x < 20 + half; x++) {
      const n = hash2(x, y, 141);
      px(ctx, x, y, y < 9 ? FLEECE[0] : n < 0.3 ? FLEECE[1] : n < 0.8 ? FLEECE[2] : FLEECE[3]);
    }
  }
  // Head (looking at the road) with the white Herdwick face
  rect(ctx, 2, 8, 9, 9, '#f2eeea');
  rect(ctx, 2, 8, 9, 2, '#ffffff');
  rect(ctx, 0, 9, 3, 2, '#f2eeea'); // ear
  rect(ctx, 10, 9, 3, 2, '#d8d2cc');
  rect(ctx, 4, 12, 2, 1, '#2a2238');
  rect(ctx, 8, 12, 2, 1, '#2a2238');
  rect(ctx, 5, 15, 3, 1, '#a89890');
  finish(ctx, width, height);
  groundShadow(ctx, 20, height, 16, 2);
  return canvas;
}

/** Bracken: a clump of russet fronds with a few still green */
export function createBrackenSprite(): HTMLCanvasElement {
  const width = 54;
  const height = 30;
  const [canvas, ctx] = createCanvas(width, height);
  for (let f = 0; f < 8; f++) {
    const bx = 6 + f * 6 + Math.round((hash2(f, 4, 151) - 0.5) * 3);
    const dir = hash2(f, 1, 151) < 0.5 ? -1 : 1;
    const h = 16 + Math.floor(hash2(f, 2, 151) * 10);
    const green = hash2(f, 3, 151) < 0.25;
    const pal = green ? [GRASS[1], GRASS[2], GRASS[3]] : [BRACKEN[1], BRACKEN[2], BRACKEN[3]];
    // A stem that rises and arches over, with leaflets alternating along it
    for (let k = 0; k < h; k++) {
      const t = k / h;
      const x = Math.round(bx + dir * Math.pow(t, 2.2) * 9);
      const y = Math.round(30 - Math.sin(t * Math.PI * 0.62) * h);
      px(ctx, x, y, pal[0]);
      if (k > 2 && k % 2 === 0) {
        const w = Math.max(1, Math.round((1 - t) * 4));
        const up = k % 4 === 0 ? -1 : 1;
        for (let j = 1; j <= w; j++) px(ctx, x - dir * (k % 4 === 0 ? j : -j) * 0 + (k % 4 === 0 ? -j : j), y + (up < 0 ? -Math.floor(j / 2) : Math.floor(j / 2)), j === w ? pal[2] : pal[1]);
      }
    }
  }
  finish(ctx, width, height);
  groundShadow(ctx, 27, height, 24, 2);
  return canvas;
}
