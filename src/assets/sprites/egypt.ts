/**
 * Egyptian roadside sprites for the Valley of Kings: a great pyramid with a gilded
 * capstone, the sphinx, a temple pylon gateway, painted papyrus columns, a reclining Anubis
 * on his shrine, a seated pharaoh colossus and clumps of papyrus reeds.
 *
 * Same visual language as the ancient ruins (sprites/ruins.ts, whose helpers these use):
 * warm sunset-lit stone, light from the upper left, a dark outline, lit rims, glowing cyan
 * glyphs and gold and pink glows, plus Egyptian lapis, turquoise and ochre paint.
 * Deterministic and drawn once at startup.
 */
import { createCanvas, fillPoly, hash2 } from '../spriteKit';
import {
  GOLD,
  ST,
  blockWall,
  crack,
  cut,
  finish,
  fireGlow,
  groundShadow,
  hole,
  px,
  rect,
  speckle,
  speckleIn,
  tone,
  toneFill,
  type Ctx,
  type Pt,
} from './ruins';

const LAPIS = ['#0d1f5c', '#1f3f9a', '#3a6be0', '#7fa8ff'] as const;
const TURQ = ['#0f5f5f', '#1a9a92', '#4fe0d0', '#b8fff2'] as const;
const OCHRE = ['#6e2416', '#a83c28', '#d8603e'] as const;
const SAND = ['#f4d08a', '#e6b86a', '#d49a52', '#b87a3e', '#8f5a2e'] as const;
const BASALT = ['#4a4060', '#2f2840', '#1c1628', '#0e0a16'] as const;
const CYAN = '#2cf6ff';
const CYAN_HALO = 'rgba(44, 246, 255, 0.16)';

/** Hieroglyphs, 5 x 7: ankh, eye, ibis, water, reed, scarab, sun disc, djed */
const HIEROGLYPHS: readonly (readonly string[])[] = [
  ['.###.', '#...#', '#...#', '.###.', '#####', '..#..', '..#..'],
  ['.....', '.###.', '#.#.#', '.###.', '..#.#', '.#..#', '#....'],
  ['.##..', '###..', '.####', '..###', '..##.', '..#..', '.##..'],
  ['#.#.#', '.#.#.', '.....', '#.#.#', '.#.#.', '.....', '#.#.#'],
  ['..#..', '.###.', '..#..', '..#..', '.#.#.', '..#..', '..#..'],
  ['#...#', '.###.', '#####', '.###.', '#####', '.###.', '#...#'],
  ['.###.', '#####', '#####', '.###.', '.....', '#####', '.....'],
  ['#.#.#', '#####', '#.#.#', '#####', '..#..', '..#..', '.###.'],
];

function glyphAt(k: number, x: number, y: number, s: number, fn: (gx: number, gy: number) => void): void {
  const g = HIEROGLYPHS[Math.abs(Math.floor(k)) % HIEROGLYPHS.length];
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] === '#') fn(x + c * s, y + r * s);
}

/** A hieroglyph cut into the stone: dark groove, lit lower edge */
function carveGlyph(ctx: Ctx, x: number, y: number, k: number, light: string = ST[1], dark: string = ST[6]): void {
  glyphAt(k, x + 1, y + 1, 1, (gx, gy) => px(ctx, gx, gy, light));
  glyphAt(k, x, y, 1, (gx, gy) => px(ctx, gx, gy, dark));
}

/** A glowing hieroglyph: soft halo, bright tube, white-hot spots */
function glowGlyph(ctx: Ctx, x: number, y: number, k: number, s = 1, colour = CYAN, halo = CYAN_HALO): void {
  glyphAt(k, x, y, s, (gx, gy) => rect(ctx, gx - 2, gy - 2, s + 4, s + 4, halo));
  glyphAt(k, x, y, s, (gx, gy) => rect(ctx, gx - 1, gy - 1, s + 2, s + 2, halo));
  glyphAt(k, x, y, s, (gx, gy) => rect(ctx, gx, gy, s, s, colour));
  glyphAt(k, x, y, s, (gx, gy) => {
    if (hash2(gx, gy, 5) < 0.4) rect(ctx, gx, gy, Math.max(1, s - 1), Math.max(1, s - 1), '#e8ffff');
  });
}

/** A column of carved glyphs */
function glyphColumn(ctx: Ctx, x: number, y0: number, y1: number, seed: number, light?: string, dark?: string): void {
  for (let y = y0, k = seed; y + 7 <= y1; y += 10, k += 3) carveGlyph(ctx, x, y, k, light, dark);
}

/** Wind-blown sand piled against the foot of a monument */
function sandDrift(ctx: Ctx, x0: number, x1: number, base: number, peak: number, seed: number): void {
  const w = x1 - x0;
  for (let i = 0; i <= w; i++) {
    const u = i / w;
    const h = Math.round(peak * Math.pow(Math.sin(Math.PI * u), 0.7) * (0.75 + 0.25 * Math.sin(u * 9 + seed)));
    for (let k = 0; k < h; k++) {
      const v = k / Math.max(1, h);
      const c = v > 0.85 ? SAND[0] : v > 0.55 ? SAND[1] : v > 0.25 ? SAND[2] : SAND[3];
      px(ctx, x0 + i, base - k - 1, c);
    }
  }
  speckle(ctx, x0, base - peak, w, peak, seed, [SAND[0], SAND[3]], 0.05);
}

/** Painted bands: a row of coloured stripes across a shape */
function bands(ctx: Ctx, x: number, y: number, w: number, colours: readonly string[], each = 2): void {
  colours.forEach((c, i) => rect(ctx, x, y + i * each, w, each, c));
}

/** Nemes headdress stripes (gold and lapis) inside a polygon */
function nemesStripes(ctx: Ctx, pts: ReadonlyArray<Pt>, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.beginPath();
  pts.forEach(([px0, py0], i) => (i ? ctx.lineTo(px0, py0) : ctx.moveTo(px0, py0)));
  ctx.closePath();
  ctx.clip();
  for (let yy = y; yy < y + h; yy += 4) {
    rect(ctx, x, yy, w, 2, GOLD[2]);
    rect(ctx, x, yy + 2, w, 2, LAPIS[1]);
    rect(ctx, x, yy, w, 1, GOLD[3]);
  }
  // Shade the right side
  rect(ctx, x + Math.round(w * 0.6), y, w, h, 'rgba(30, 14, 40, 0.28)');
  ctx.restore();
}

/** Softly glowing gold light (for capstones, sun discs and the like) */
function goldGlow(ctx: Ctx, cx: number, cy: number, r: number): void {
  fireGlow(ctx, cx, cy, r, '255, 214, 107', 0.38);
  fireGlow(ctx, cx, cy, r * 0.6, '255, 42, 133', 0.22);
}

// ---------------------------------------------------------------------------

/**
 * A great pyramid on the skyline: smooth limestone casing, sunlit left face, shaded right
 * face, a gilded capstone that glows, a dark entrance and sand drifted against its foot.
 */
export function createEgyptPyramidSprite(): HTMLCanvasElement {
  const width = 260;
  const height = 176;
  const [canvas, ctx] = createCanvas(width, height);
  const apex: Pt = [128, 12];
  const ridgeFoot: Pt = [150, 166];
  const left: Pt = [4, 166];
  const right: Pt = [256, 166];

  // Lit face: limestone courses, a little rougher and darker low down where the casing is worn
  const litFace: Pt[] = [apex, left, ridgeFoot];
  toneFill(ctx, litFace, (x, y) => {
    const course = y % 6 === 0 ? 1.1 : 0;
    const block = hash2(Math.floor((x + (Math.floor(y / 6) % 2) * 5) / 11), Math.floor(y / 6), 31);
    return 0.5 + (y / height) * 1.1 + course + (block < 0.15 ? 0.7 : block > 0.9 ? -0.4 : 0);
  });
  speckleIn(ctx, litFace, 4, 12, 150, 156, 32, [ST[0], ST[3]], 0.05);
  // Shaded face
  const shadeFace: Pt[] = [apex, ridgeFoot, right];
  toneFill(ctx, shadeFace, (x, y) => {
    const course = y % 6 === 0 ? 0.9 : 0;
    const block = hash2(Math.floor((x + (Math.floor(y / 6) % 2) * 5) / 11), Math.floor(y / 6), 33);
    return 3.5 + ((x - 128) / 128) * 0.9 + course + (block < 0.15 ? 0.6 : 0);
  });
  speckleIn(ctx, shadeFace, 128, 12, 128, 156, 34, [ST[3], ST[6]], 0.05);
  // Warm sunset light glancing along the ridge
  for (let y = 36; y < 166; y++) {
    const t = (y - 12) / 154;
    const x = Math.round(apex[0] + (ridgeFoot[0] - apex[0]) * t);
    rect(ctx, x - 2, y, 2, 1, 'rgba(255, 226, 170, 0.35)');
  }
  // Stepped edges where the casing stones have fallen (lower part)
  for (let y = 80; y < 166; y += 6) {
    const t = (y - 12) / 154;
    const lx = Math.round(apex[0] + (left[0] - apex[0]) * t);
    const rx = Math.round(apex[0] + (right[0] - apex[0]) * t);
    if (hash2(y, 1, 35) < 0.55) cut(ctx, [[lx - 1, y], [lx + 4, y], [lx - 1, y + 5]]);
    if (hash2(y, 2, 35) < 0.55) cut(ctx, [[rx + 1, y], [rx - 4, y], [rx + 1, y + 5]]);
  }
  // Entrance on the lit face
  rect(ctx, 104, 116, 10, 9, '#150f20');
  rect(ctx, 104, 116, 10, 2, '#07040c');
  rect(ctx, 102, 113, 14, 3, ST[1]);
  rect(ctx, 102, 113, 14, 1, ST[0]);
  crack(ctx, 70, 120, 22, 36);
  crack(ctx, 182, 100, 30, 37);
  hole(ctx, 60, 140, 10, 6);

  // Gilded capstone (pyramidion)
  const capY = 36;
  const t = (capY - 12) / 154;
  const capL = Math.round(apex[0] + (left[0] - apex[0]) * t);
  const capR = Math.round(apex[0] + (right[0] - apex[0]) * t);
  const capM = Math.round(apex[0] + (ridgeFoot[0] - apex[0]) * t);
  fillPoly(ctx, [apex, [capL, capY], [capM, capY]], GOLD[2]);
  fillPoly(ctx, [apex, [capM, capY], [capR, capY]], GOLD[1]);
  fillPoly(ctx, [apex, [apex[0] - 4, 22], [capL + 3, capY - 1], [capL + 6, capY - 1]], GOLD[3]);
  fillPoly(ctx, [[apex[0] + 2, 18], [capR - 2, capY], [capR - 8, capY]], GOLD[0]);
  rect(ctx, capL, capY, capR - capL, 2, GOLD[1]);
  rect(ctx, capL, capY, capM - capL, 1, GOLD[3]);

  // Sand drifted against the foot
  sandDrift(ctx, 0, 110, 168, 12, 3);
  sandDrift(ctx, 140, 260, 168, 9, 5);

  finish(ctx, width, height);
  // Glowing glyph over the entrance and the shining capstone
  glowGlyph(ctx, 106, 104, 0);
  goldGlow(ctx, apex[0], 24, 34);
  for (const [sx, sy] of [[apex[0], 6], [apex[0] - 10, 16], [apex[0] + 9, 14]] as const) {
    px(ctx, sx, sy, '#fff6c4');
    px(ctx, sx - 1, sy, 'rgba(255, 233, 160, 0.6)');
    px(ctx, sx + 1, sy, 'rgba(255, 233, 160, 0.6)');
  }
  groundShadow(ctx, 130, height, 128, 6);
  return canvas;
}

/**
 * The sphinx: a lion's body lying on a carved plinth, paws out in front, the pharaoh's head
 * in a striped gold-and-lapis nemes headdress with a cobra on the brow.
 */
export function createSphinxSprite(): HTMLCanvasElement {
  const width = 220;
  const height = 124;
  const [canvas, ctx] = createCanvas(width, height);

  // Plinth with a glyph band
  blockWall(ctx, 4, 100, 212, 24, 12, 28, 41, 2, 1.6);
  rect(ctx, 4, 100, 212, 2, ST[0]);
  rect(ctx, 4, 109, 212, 6, ST[4]);
  rect(ctx, 4, 109, 212, 1, ST[6]);
  rect(ctx, 4, 115, 212, 1, ST[1]);

  // Body: a long loaf with the haunch raised at the back
  const body: Pt[] = [
    [62, 100], [64, 70], [80, 58], [140, 56], [176, 54], [198, 60], [212, 76], [214, 100],
  ];
  toneFill(ctx, body, (x, y) => 0.7 + ((y - 54) / 46) * 2.2 + (x > 180 ? 0.4 : 0) + (hash2(x >> 2, y >> 2, 42) - 0.5) * 0.5);
  speckleIn(ctx, body, 60, 54, 156, 46, 43, [ST[0], ST[4]], 0.06);
  // Back legs folded under, the tail curled along the plinth
  fillPoly(ctx, [[176, 78], [204, 74], [210, 100], [172, 100]], tone(2.6));
  rect(ctx, 176, 78, 26, 2, ST[1]);
  for (let i = 0; i < 30; i++) px(ctx, 182 + i, 97 - Math.round(Math.sin(i / 5) * 2), ST[5]);
  // Ribs and the line of the shoulder
  for (let i = 0; i < 4; i++) rect(ctx, 104 + i * 12, 66 + i, 1, 14, 'rgba(60, 40, 40, 0.3)');
  rect(ctx, 66, 76, 30, 1, 'rgba(60, 40, 40, 0.35)');

  // Front paws stretched out
  fillPoly(ctx, [[10, 92], [70, 90], [72, 100], [8, 100]], tone(1.4));
  fillPoly(ctx, [[14, 84], [66, 82], [68, 90], [12, 92]], tone(0.8));
  rect(ctx, 12, 84, 54, 1, ST[0]);
  for (let x = 12; x < 22; x += 3) rect(ctx, x, 86, 1, 12, ST[4]);

  // Chest and neck under the headdress
  fillPoly(ctx, [[54, 92], [56, 56], [78, 56], [80, 92]], tone(1.6));

  // Nemes headdress: wide at the shoulders, lappets falling in front
  const nemes: Pt[] = [[34, 20], [74, 18], [84, 30], [86, 64], [76, 72], [70, 52], [44, 52], [38, 74], [28, 66], [28, 34]];
  fillPoly(ctx, nemes, GOLD[2]);
  nemesStripes(ctx, nemes, 26, 16, 62, 60);
  // Face in front of the headdress (looking left down the road)
  const face: Pt[] = [[30, 28], [46, 26], [48, 52], [40, 58], [32, 56], [26, 48], [24, 38]];
  toneFill(ctx, face, (x, y) => 0.6 + ((x - 24) / 24) * 1.6 + (y > 50 ? 0.6 : 0));
  rect(ctx, 28, 36, 6, 2, '#2a1830'); // kohl-lined eye
  px(ctx, 30, 36, '#f6e3b4');
  rect(ctx, 25, 34, 9, 1, ST[5]); // brow
  rect(ctx, 22, 42, 4, 3, tone(1)); // nose
  rect(ctx, 26, 49, 6, 1, ST[5]); // mouth
  rect(ctx, 33, 56, 5, 10, tone(2.2)); // false beard
  for (let y = 57; y < 66; y += 2) rect(ctx, 33, y, 5, 1, ST[4]);
  // Uraeus cobra on the brow
  rect(ctx, 30, 18, 4, 8, GOLD[2]);
  rect(ctx, 29, 16, 6, 3, GOLD[3]);
  px(ctx, 31, 17, OCHRE[1]);

  crack(ctx, 150, 62, 18, 44);
  hole(ctx, 120, 88, 8, 5);
  sandDrift(ctx, 120, 220, 101, 10, 7);
  sandDrift(ctx, 0, 40, 101, 6, 8);

  finish(ctx, width, height);
  // Glowing glyphs in the plinth band
  for (let x = 20, k = 0; x < 200; x += 20, k++) glowGlyph(ctx, x, 109 - 1, k);
  groundShadow(ctx, 110, height, 108, 4);
  return canvas;
}

/**
 * Temple pylon: two sloping towers under a flared cornice, a gateway with a winged sun disc
 * over it, carved reliefs, painted bands and flagpoles flying pink and cyan pennants.
 */
export function createTemplePylonSprite(): HTMLCanvasElement {
  const width = 240;
  const height = 176;
  const [canvas, ctx] = createCanvas(width, height);
  const top = 34;
  const base = 172;

  const tower = (x0: number, x1: number, seed: number, shade: number): void => {
    const slope = 10;
    blockWall(ctx, x0, top, x1 - x0, base - top, 10, 26, seed, 1.6 + shade, 1.8);
    // Taper: cut away the wedges outside the sloping sides
    cut(ctx, [[x0 - 1, top - 1], [x0 + slope, top - 1], [x0 - 1, base]]);
    cut(ctx, [[x1 + 1, top - 1], [x1 - slope, top - 1], [x1 + 1, base]]);
    // Torus moulding down the corners and the flared cornice on top
    for (let y = top; y < base; y++) {
      const t = (y - top) / (base - top);
      const l = Math.round(x0 + slope * (1 - t));
      const r = Math.round(x1 - slope * (1 - t));
      rect(ctx, l, y, 2, 1, ST[0]);
      rect(ctx, r - 2, y, 2, 1, ST[4]);
    }
    const cl = x0 + slope - 4;
    const cr = x1 - slope + 4;
    fillPoly(ctx, [[cl, top - 14], [cr, top - 14], [cr - 4, top], [cl + 4, top]], tone(1.2 + shade));
    rect(ctx, cl, top - 14, cr - cl, 2, ST[0]);
    bands(ctx, cl + 4, top - 2, cr - cl - 8, [LAPIS[1], GOLD[2], TURQ[1]], 1);
    for (let x = cl + 2; x < cr - 2; x += 6) rect(ctx, x, top - 11, 3, 7, x % 12 < 6 ? TURQ[1] : LAPIS[1]);
    // Relief: a striding figure and glyph columns
    const mid = Math.round((x0 + x1) / 2);
    glyphColumn(ctx, mid - 26, top + 14, base - 30, seed);
    glyphColumn(ctx, mid + 20, top + 14, base - 30, seed + 5);
    fillPoly(ctx, [[mid - 6, top + 20], [mid + 6, top + 20], [mid + 8, top + 50], [mid + 4, top + 96], [mid - 4, top + 96], [mid - 8, top + 50]], tone(3 + shade));
    rect(ctx, mid - 4, top + 12, 8, 9, tone(3.4 + shade));
    rect(ctx, mid - 7, top + 10, 14, 3, GOLD[1]);
    fillPoly(ctx, [[mid - 4, top + 96], [mid - 12, base - 14], [mid - 6, base - 14], [mid, top + 100]], tone(3.2 + shade));
    fillPoly(ctx, [[mid + 4, top + 96], [mid + 10, base - 14], [mid + 4, base - 14], [mid, top + 100]], tone(3.2 + shade));
    rect(ctx, mid - 18, top + 40, 12, 2, tone(3.2 + shade)); // outstretched arm
    rect(ctx, mid - 20, top + 36, 3, 9, GOLD[1]); // an ankh in hand
    // Right half of each tower in the shade
    rect(ctx, mid + 8, top - 14, x1 - mid, base - top + 14, 'rgba(40, 20, 50, 0.18)');
  };
  tower(6, 104, 51, 0);
  tower(136, 234, 52, 0.6);

  // Gateway between the towers
  blockWall(ctx, 96, 74, 48, base - 74, 10, 16, 53, 1.8, 1.4);
  rect(ctx, 106, 96, 28, base - 96, '#150f20');
  rect(ctx, 106, 96, 28, 3, '#07040c');
  const gate = ctx.createLinearGradient(0, 96, 0, base);
  gate.addColorStop(0, 'rgba(255, 42, 133, 0)');
  gate.addColorStop(1, 'rgba(255, 42, 133, 0.55)');
  ctx.fillStyle = gate;
  ctx.fillRect(106, 96, 28, base - 96);
  // Lintel and cornice over the gate
  fillPoly(ctx, [[92, 64], [148, 64], [144, 76], [96, 76]], tone(1.2));
  rect(ctx, 92, 64, 56, 2, ST[0]);
  bands(ctx, 96, 76, 48, [GOLD[1], LAPIS[1]], 1);
  rect(ctx, 98, 80, 44, 14, tone(1.8));

  // Flagpoles in their niches, pennants streaming
  for (const [x, pink] of [[24, true], [84, false], [156, true], [216, false]] as const) {
    rect(ctx, x, 8, 2, base - 8, '#6b4a2a');
    rect(ctx, x, 8, 1, base - 8, '#a8794a');
    rect(ctx, x - 1, 6, 4, 3, GOLD[2]);
    const c = pink ? ['#ff2a85', '#ff7ac0'] : [CYAN, '#b8fff8'];
    for (let i = 0; i < 18; i++) {
      const y = 10 + Math.round(Math.sin(i / 3) * 2);
      rect(ctx, x + 2 + i, y, 1, Math.max(1, 6 - Math.floor(i / 4)), c[i % 4 === 0 ? 1 : 0]);
    }
  }
  crack(ctx, 40, 120, 26, 54);
  crack(ctx, 200, 90, 30, 55);
  hole(ctx, 170, 150, 10, 7);
  sandDrift(ctx, 0, 70, base, 9, 11);
  sandDrift(ctx, 176, 240, base, 8, 12);

  finish(ctx, width, height);
  // Winged sun disc over the gate: gold disc, turquoise and lapis wings, glowing
  goldGlow(ctx, 120, 87, 26);
  for (let i = 0; i < 18; i++) {
    const h = Math.max(1, 5 - Math.floor(i / 4));
    rect(ctx, 112 - i, 86 - Math.round(i * 0.2), 1, h, i % 3 === 0 ? TURQ[2] : LAPIS[2]);
    rect(ctx, 128 + i, 86 - Math.round(i * 0.2), 1, h, i % 3 === 0 ? TURQ[2] : LAPIS[2]);
  }
  for (let dy = -4; dy <= 4; dy++) {
    const half = Math.round(Math.sqrt(16.5 - dy * dy));
    rect(ctx, 120 - half, 87 + dy, half * 2, 1, dy < -1 ? GOLD[3] : GOLD[2]);
  }
  // Glowing cartouches on the towers
  for (const [x, k] of [[49, 1], [179, 6]] as const) {
    rect(ctx, x - 3, 140, 13, 22, 'rgba(44, 246, 255, 0.12)');
    glowGlyph(ctx, x, 142, k);
    glowGlyph(ctx, x, 152, k + 2);
  }
  groundShadow(ctx, 120, height, 118, 5);
  return canvas;
}

/**
 * Papyrus column: a bundle-ribbed shaft on a round base, painted bands at the neck, a
 * cartouche of glyphs, and an open papyrus capital of turquoise and lapis petals.
 */
export function createLotusColumnSprite(): HTMLCanvasElement {
  const width = 56;
  const height = 212;
  const [canvas, ctx] = createCanvas(width, height);

  // Round base
  fillPoly(ctx, [[4, 212], [6, 202], [50, 202], [52, 212]], tone(2.2));
  rect(ctx, 6, 202, 44, 2, ST[0]);

  // Shaft: ribs of the papyrus bundle, lit left to dark right, a little fatter at the foot
  const shaftPts: Pt[] = [[12, 202], [14, 60], [42, 60], [44, 202]];
  toneFill(ctx, shaftPts, (x) => {
    const rib = (x - 12) % 7;
    return 0.5 + ((x - 12) / 32) * 3.4 + (rib === 0 ? 1.2 : rib === 1 ? 0.5 : 0);
  });
  speckleIn(ctx, shaftPts, 12, 60, 32, 142, 61, [ST[0], ST[4]], 0.06);
  // Ties round the neck: painted bands
  bands(ctx, 13, 62, 30, [LAPIS[1], GOLD[2], OCHRE[1], TURQ[1], GOLD[2], LAPIS[1]], 2);
  rect(ctx, 30, 62, 13, 12, 'rgba(30, 14, 40, 0.3)');
  // Cartouche with glyphs
  rect(ctx, 20, 96, 16, 60, ST[1]);
  rect(ctx, 20, 96, 16, 1, ST[0]);
  rect(ctx, 19, 96, 1, 60, ST[5]);
  rect(ctx, 36, 96, 1, 60, ST[5]);
  rect(ctx, 20, 155, 16, 2, ST[5]);
  glyphColumn(ctx, 25, 100, 152, 2, ST[1], OCHRE[0]);
  // Faded paint down the lit side
  for (let y = 80; y < 196; y += 6) rect(ctx, 14, y, 2, 3, y % 12 === 2 ? TURQ[1] : 'rgba(168, 60, 40, 0.5)');
  crack(ctx, 33, 160, 26, 62);

  // Open papyrus capital: a flared bell of petals, gold rim
  const bell: Pt[] = [[14, 60], [2, 26], [54, 26], [42, 60]];
  fillPoly(ctx, bell, TURQ[1]);
  ctx.save();
  ctx.beginPath();
  bell.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 9; i++) {
    const x = 4 + i * 6;
    fillPoly(ctx, [[28, 62], [x - 1, 26], [x + 5, 26]], i % 2 === 0 ? LAPIS[1] : TURQ[1]);
    rect(ctx, x + 1, 27, 1, 10, i % 2 === 0 ? LAPIS[2] : TURQ[2]);
  }
  rect(ctx, 32, 26, 24, 36, 'rgba(30, 14, 40, 0.25)');
  ctx.restore();
  rect(ctx, 2, 25, 52, 3, GOLD[2]);
  rect(ctx, 2, 25, 26, 1, GOLD[3]);
  // Abacus block on top
  blockWall(ctx, 10, 12, 36, 13, 13, 40, 63, 1.6, 1.8);
  rect(ctx, 10, 12, 36, 1, ST[0]);

  finish(ctx, width, height);
  glowGlyph(ctx, 25, 118, 0);
  groundShadow(ctx, 28, height, 26, 3);
  return canvas;
}

/**
 * Anubis: the black jackal lying on his gilded shrine, ears up, a gold collar, glowing
 * glyphs along the shrine.
 */
export function createAnubisShrineSprite(): HTMLCanvasElement {
  const width = 90;
  const height = 132;
  const [canvas, ctx] = createCanvas(width, height);

  // The shrine: dark wood with gold trim and a cornice
  fillPoly(ctx, [[6, 132], [8, 82], [82, 82], [84, 132]], BASALT[2]);
  rect(ctx, 8, 82, 74, 2, GOLD[3]);
  rect(ctx, 8, 84, 74, 3, GOLD[1]);
  rect(ctx, 6, 124, 78, 3, GOLD[1]);
  rect(ctx, 6, 124, 78, 1, GOLD[3]);
  for (let x = 12; x < 80; x += 8) rect(ctx, x, 89, 4, 6, x % 16 < 8 ? TURQ[1] : LAPIS[1]);
  rect(ctx, 46, 87, 38, 37, 'rgba(0, 0, 0, 0.25)');
  fillPoly(ctx, [[4, 82], [86, 82], [84, 76], [6, 76]], BASALT[1]);
  rect(ctx, 6, 76, 78, 1, BASALT[0]);

  // Jackal body lying along the shrine
  const body: Pt[] = [[24, 76], [26, 60], [40, 52], [70, 52], [82, 58], [84, 76]];
  fillPoly(ctx, body, BASALT[1]);
  fillPoly(ctx, [[26, 60], [40, 52], [70, 52], [78, 55], [70, 57], [40, 57]], BASALT[0]);
  rect(ctx, 70, 66, 14, 10, BASALT[2]); // haunch
  rect(ctx, 8, 70, 26, 6, BASALT[1]); // front legs
  rect(ctx, 8, 70, 26, 1, BASALT[0]);
  // Head held high, long snout to the left, tall pointed ears
  const head: Pt[] = [[18, 44], [26, 26], [36, 24], [42, 34], [40, 56], [28, 60], [20, 54]];
  fillPoly(ctx, head, BASALT[1]);
  fillPoly(ctx, [[4, 40], [22, 36], [24, 46], [6, 46]], BASALT[1]); // snout
  rect(ctx, 4, 40, 18, 1, BASALT[0]);
  fillPoly(ctx, [[24, 28], [26, 6], [32, 26]], BASALT[1]); // ears
  fillPoly(ctx, [[32, 26], [36, 4], [40, 28]], BASALT[2]);
  fillPoly(ctx, [[27, 24], [27, 12], [30, 24]], GOLD[1]);
  fillPoly(ctx, [[35, 24], [36, 12], [38, 25]], GOLD[0]);
  rect(ctx, 22, 34, 5, 2, GOLD[2]); // eye
  px(ctx, 23, 34, '#fff0a8');
  rect(ctx, 24, 48, 18, 5, GOLD[2]); // collar
  rect(ctx, 24, 48, 18, 1, GOLD[3]);
  rect(ctx, 30, 50, 5, 2, OCHRE[1]);

  finish(ctx, width, height);
  for (let x = 14, k = 2; x < 80; x += 14, k++) glowGlyph(ctx, x, 104, k);
  groundShadow(ctx, 45, height, 42, 3);
  return canvas;
}

/**
 * Seated pharaoh colossus: hands on knees on a carved throne, nemes headdress and double
 * crown, false beard, paint worn from the stone, glowing glyphs on the pedestal.
 */
export function createPharaohColossusSprite(): HTMLCanvasElement {
  const width = 132;
  const height = 224;
  const [canvas, ctx] = createCanvas(width, height);

  // Pedestal and throne
  blockWall(ctx, 6, 200, 120, 24, 12, 30, 71, 2.2, 1.6);
  rect(ctx, 6, 200, 120, 2, ST[0]);
  blockWall(ctx, 14, 108, 104, 92, 14, 34, 72, 2.6, 1.8);
  rect(ctx, 14, 108, 104, 2, ST[1]);
  glyphColumn(ctx, 20, 124, 196, 7);
  glyphColumn(ctx, 106, 124, 196, 11, ST[3], ST[6]);

  // Legs and feet
  const legL: Pt[] = [[36, 140], [60, 140], [58, 200], [34, 200]];
  const legR: Pt[] = [[72, 140], [96, 140], [98, 200], [74, 200]];
  toneFill(ctx, legL, (x) => 0.6 + ((x - 34) / 26) * 2);
  toneFill(ctx, legR, (x) => 1.4 + ((x - 72) / 26) * 2.4);
  rect(ctx, 32, 196, 30, 6, tone(1.2));
  rect(ctx, 72, 196, 30, 6, tone(2.4));
  // Kilt and forearms resting on the knees
  fillPoly(ctx, [[34, 118], [98, 118], [100, 142], [32, 142]], tone(1.4));
  for (let x = 36; x < 98; x += 4) rect(ctx, x, 124, 1, 18, ST[3]);
  rect(ctx, 30, 128, 32, 9, tone(1));
  rect(ctx, 70, 128, 32, 9, tone(2.6));
  rect(ctx, 30, 128, 32, 1, ST[0]);
  // Torso
  const torso: Pt[] = [[32, 70], [100, 70], [92, 120], [40, 120]];
  toneFill(ctx, torso, (x, y) => 0.6 + ((x - 32) / 68) * 2.8 + (y > 110 ? 0.5 : 0));
  rect(ctx, 48, 86, 36, 1, 'rgba(60, 40, 40, 0.3)');
  // Broad collar: painted bands
  for (let r = 0; r < 4; r++) {
    const w = 54 - r * 6;
    rect(ctx, 66 - w / 2, 70 + r * 3, w, 3, [TURQ[1], GOLD[2], LAPIS[1], OCHRE[1]][r]);
  }
  // Head in the nemes, lappets down onto the chest
  const nemes: Pt[] = [[44, 34], [88, 34], [94, 52], [92, 84], [82, 86], [80, 62], [52, 62], [50, 86], [40, 84], [38, 52]];
  fillPoly(ctx, nemes, GOLD[2]);
  nemesStripes(ctx, nemes, 36, 30, 60, 58);
  const face: Pt[] = [[52, 38], [80, 38], [80, 60], [72, 68], [60, 68], [52, 60]];
  toneFill(ctx, face, (x, y) => 0.5 + ((x - 52) / 28) * 2.2 + (y > 62 ? 0.5 : 0));
  rect(ctx, 56, 46, 7, 2, '#2a1830');
  rect(ctx, 69, 46, 7, 2, '#2a1830');
  px(ctx, 59, 46, ST[0]);
  px(ctx, 72, 46, ST[0]);
  rect(ctx, 64, 50, 4, 8, tone(1.4));
  rect(ctx, 61, 61, 10, 1, ST[5]);
  rect(ctx, 62, 68, 8, 12, tone(2)); // false beard
  for (let y = 70; y < 80; y += 2) rect(ctx, 62, y, 8, 1, ST[4]);
  // Double crown: the white crown inside the red
  fillPoly(ctx, [[48, 36], [84, 36], [82, 22], [50, 22]], OCHRE[1]);
  rect(ctx, 50, 22, 32, 2, OCHRE[2]);
  rect(ctx, 76, 4, 8, 20, OCHRE[1]);
  fillPoly(ctx, [[56, 22], [76, 22], [70, 2], [62, 2]], ST[0]);
  fillPoly(ctx, [[66, 22], [76, 22], [70, 2]], ST[2]);
  rect(ctx, 64, 30, 4, 8, GOLD[2]); // uraeus
  // Weathering: a crack, a missing chip and the paint mostly gone on the right
  crack(ctx, 86, 92, 26, 73);
  hole(ctx, 90, 160, 8, 8);
  rect(ctx, 80, 34, 16, 60, 'rgba(40, 20, 50, 0.16)');
  sandDrift(ctx, 0, 50, 201, 7, 13);
  sandDrift(ctx, 92, 132, 201, 6, 14);

  finish(ctx, width, height);
  for (let x = 22, k = 3; x < 116; x += 18, k++) glowGlyph(ctx, x, 208, k);
  goldGlow(ctx, 66, 34, 14);
  groundShadow(ctx, 66, height, 62, 4);
  return canvas;
}

/** Papyrus reeds: a clump of tall green stems, each topped with a fanned head */
export function createPapyrusSprite(): HTMLCanvasElement {
  const width = 70;
  const height = 96;
  const [canvas, ctx] = createCanvas(width, height);
  const GREEN = ['#0f4a2a', '#1f7a3a', '#3fae4a', '#9be06a'] as const;
  for (let i = 0; i < 9; i++) {
    const baseX = 14 + i * 5 + Math.round((hash2(i, 1, 81) - 0.5) * 4);
    const topY = 14 + Math.round(hash2(i, 2, 81) * 34);
    const lean = (hash2(i, 3, 81) - 0.5) * 16;
    for (let y = topY; y < 94; y++) {
      const t = (94 - y) / (94 - topY);
      const x = Math.round(baseX + lean * t * t);
      rect(ctx, x, y, 2, 1, i % 3 === 0 ? GREEN[2] : GREEN[1]);
      px(ctx, x, y, GREEN[3]);
    }
    // Fanned head of thin rays
    const hx = Math.round(baseX + lean);
    for (let a = -5; a <= 5; a++) {
      for (let r = 1; r < 9; r++) {
        const x = Math.round(hx + Math.sin(a * 0.28) * r);
        const y = Math.round(topY - Math.cos(a * 0.28) * r * 0.8);
        px(ctx, x, y, r > 6 ? GREEN[3] : GREEN[2]);
      }
    }
  }
  // Leaves at the foot
  for (let i = 0; i < 12; i++) {
    const x = 8 + i * 5;
    fillPoly(ctx, [[x, 96], [x + 3, 76 + Math.round(hash2(i, 4, 81) * 8)], [x + 6, 96]], i % 2 ? GREEN[0] : GREEN[1]);
  }
  finish(ctx, width, height);
  groundShadow(ctx, 35, height, 30, 3);
  return canvas;
}
