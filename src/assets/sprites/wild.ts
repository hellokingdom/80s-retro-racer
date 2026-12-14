/**
 * Desert and coast nature sprites: cactus, mesa, dry shrub, Joshua tree, fan palm, sea rock,
 * sailboat and lighthouse. Drawn once at startup; all jitter is deterministic (hash2).
 * Light comes from the upper left.
 */
import { createCanvas, fillPoly, hash2, pixelLine, shadeHex } from '../spriteKit';

type Ctx = CanvasRenderingContext2D;

const rect = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void => {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
};

/** Cylinder shading from the left (lit) edge to the right (shaded) edge, t in 0..1 */
const cylAmt = (t: number): number => (t < 0.16 ? 0.3 : t < 0.38 ? 0.14 : t < 0.62 ? 0 : t < 0.82 ? -0.2 : -0.4);

/** Soft pixel ellipse used for ground shadows */
function groundShadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, colour: string): void {
  ctx.fillStyle = colour;
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2));
    ctx.fillRect(cx - half, cy + dy, half * 2, 1);
  }
}

/** Sandy mound with pebbles at a prop's foot */
function sandFoot(ctx: Ctx, cx: number, bottom: number, rx: number, ry: number, seed: number): void {
  for (let dy = 0; dy < ry; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - ((ry - 1 - dy) / ry) ** 2));
    const y = bottom - ry + dy;
    const xl = cx - half;
    rect(ctx, xl, y, half * 2, 1, '#b08a58');
    rect(ctx, xl, y, Math.max(1, Math.round(half * 0.7)), 1, dy < ry / 2 ? '#e0bd82' : '#caa56c');
    rect(ctx, cx + Math.round(half * 0.55), y, Math.max(1, Math.round(half * 0.45)), 1, '#8c6a42');
  }
  for (let i = 0; i < Math.round(rx / 3); i++) {
    const x = cx - rx + Math.floor(hash2(i, 3, seed) * rx * 2);
    const y = bottom - 1 - Math.floor(hash2(i, 4, seed) * (ry - 1));
    rect(ctx, x, y, 2, 1, hash2(i, 5, seed) > 0.5 ? '#6a4e34' : '#f0d49a');
  }
}

// ---------------------------------------------------------------------------
// Cactus
// ---------------------------------------------------------------------------

function cactusColumn(ctx: Ctx, x: number, y: number, w: number, h: number, roundBottom: boolean, seed: number): void {
  const base = '#2f8a52';
  const r = w / 2;
  const ribs = w >= 16 ? 5 : 4;
  const shades = new Map<number, string>();
  const shade = (a: number): string => {
    const k = Math.round(a * 100);
    let s = shades.get(k);
    if (!s) {
      s = shadeHex(base, a);
      shades.set(k, s);
    }
    return s;
  };
  for (let row = 0; row < h; row++) {
    let inset = 0;
    if (row < r) {
      const dy = r - row - 0.5;
      inset = Math.round(r - Math.sqrt(Math.max(0, r * r - dy * dy)));
    } else if (roundBottom && row >= h - 5) {
      const dy = row - (h - 5) + 0.5;
      inset = Math.round(5 - Math.sqrt(Math.max(0, 25 - dy * dy)));
    }
    for (let i = inset; i < w - inset; i++) {
      const t = (i + 0.5) / w;
      let amt = cylAmt(t);
      const rib = Math.floor(t * ribs);
      const frac = t * ribs - rib;
      if (rib > 0 && frac < 0.16) amt -= 0.22;
      else if (frac > 0.45 && frac < 0.62) amt += 0.07;
      const edge = i === inset || i === w - inset - 1 || row === 0;
      ctx.fillStyle = edge ? '#10402a' : shade(amt);
      ctx.fillRect(x + i, y + row, 1, 1);
    }
  }
  // Spines: pale dots along the rib grooves
  for (let k = 1; k < ribs; k++) {
    const gx = x + Math.round((k * w) / ribs);
    for (let row = Math.ceil(r) + 1; row < h - 3; row += 4) {
      const n = hash2(k, row, seed);
      if (n < 0.3) continue;
      const yy = y + row + (n > 0.7 ? 1 : 0);
      rect(ctx, gx, yy, 1, 1, '#f2ecb0');
      if (n > 0.55) rect(ctx, gx + (k < ribs / 2 ? -1 : 1), yy - 1, 1, 1, '#d9cf86');
    }
  }
  // Top spines on the cap
  for (let i = 2; i < w - 2; i += 3) rect(ctx, x + i, y - 1 + (i % 2), 1, 1, '#e8e29a');
}

function cactusElbow(ctx: Ctx, x0: number, x1: number, y: number, h: number): void {
  const base = '#2f8a52';
  for (let r = 0; r < h; r++) {
    const t = (r + 0.5) / h;
    const amt = t < 0.25 ? 0.25 : t < 0.5 ? 0.05 : t < 0.75 ? -0.15 : -0.35;
    const edge = r === 0 || r === h - 1;
    rect(ctx, x0, y + r, x1 - x0, 1, edge ? '#10402a' : shadeHex(base, amt));
  }
  for (let x = x0 + 3; x < x1 - 2; x += 5) rect(ctx, x, y + 3 + (x % 3), 1, 1, '#f2ecb0');
}

function cactusFlower(ctx: Ctx, x: number, y: number, s: number): void {
  rect(ctx, x, y + 1, 3 * s, 2 * s, '#c02a78');
  rect(ctx, x + 1, y, 3 * s - 2, 2 * s + 1, '#ff4fa3');
  rect(ctx, x + 1, y, 1, 1, '#ffb0d8');
  rect(ctx, x + s, y + s, s, s, '#ffe96b');
}

/** Saguaro with ribbed, spined arms, a pink bloom and sand at its foot */
export function createCactusSprite(): HTMLCanvasElement {
  const width = 70;
  const height = 160;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 38, 157, 30, 2, 'rgba(20, 8, 30, 0.38)');
  sandFoot(ctx, 35, 160, 26, 5, 11);

  // Arms behind the trunk
  cactusColumn(ctx, 6, 42, 14, 48, true, 2);
  cactusElbow(ctx, 13, 30, 78, 12);
  cactusColumn(ctx, 52, 60, 14, 48, true, 3);
  cactusElbow(ctx, 40, 59, 96, 12);
  // Trunk
  cactusColumn(ctx, 26, 6, 18, 154, false, 1);
  // Shadow the trunk casts where the arms join
  rect(ctx, 26, 90, 1, 3, '#0c3320');

  cactusFlower(ctx, 32, 1, 2);
  cactusFlower(ctx, 10, 38, 1);
  cactusFlower(ctx, 57, 56, 1);
  // Sand drifted in front of the trunk base
  rect(ctx, 22, 157, 26, 3, '#b08a58');
  rect(ctx, 22, 157, 14, 1, '#e0bd82');
  rect(ctx, 38, 159, 10, 1, '#8c6a42');
  return canvas;
}

// ---------------------------------------------------------------------------
// Mesa
// ---------------------------------------------------------------------------

/** Layered red-rock mesa with strata, cracks, a sunlit cap and sandy scree */
export function createMesaSprite(): HTMLCanvasElement {
  const width = 260;
  const height = 140;
  const [canvas, ctx] = createCanvas(width, height);

  const outline: Array<[number, number]> = [
    [0, 140], [12, 104], [16, 98], [16, 80], [21, 78], [21, 62], [34, 50], [50, 40], [92, 38], [120, 35],
    [200, 34], [212, 40], [228, 58], [232, 76], [238, 78], [240, 100], [248, 104], [260, 140],
  ];
  ctx.save();
  ctx.beginPath();
  outline.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.clip();

  // Strata bands
  const palette = ['#c95a36', '#a43f2d', '#d86f3e', '#9a3a2b', '#b84a30', '#8a3328'];
  let y = 40;
  let band = 0;
  const bands: number[] = [];
  while (y < height) {
    const bh = 6 + Math.floor(hash2(band, 1, 5) * 7);
    const colour = palette[Math.floor(hash2(band, 2, 5) * palette.length)];
    const g = ctx.createLinearGradient(0, 0, width, 0);
    g.addColorStop(0, shadeHex(colour, 0.14));
    g.addColorStop(0.75, shadeHex(colour, -0.08));
    g.addColorStop(1, shadeHex(colour, -0.2));
    ctx.fillStyle = g;
    ctx.fillRect(0, y, width, bh);
    rect(ctx, 0, y, width, 1, shadeHex(colour, 0.22));
    rect(ctx, 0, y + bh - 1, width, 1, shadeHex(colour, -0.32));
    bands.push(y);
    y += bh;
    band++;
  }
  // Top of the cap: the sunlit plateau lip
  rect(ctx, 0, 30, width, 10, '#e98447');
  rect(ctx, 0, 30, width, 4, '#f4a15f');
  rect(ctx, 0, 34, width, 1, '#fcc58a');
  rect(ctx, 0, 40, width, 1, '#7a2c22');
  rect(ctx, 0, 41, width, 1, '#b04b30');
  // Cap overhang shadow cast onto the face below
  ctx.fillStyle = 'rgba(60, 15, 30, 0.3)';
  ctx.fillRect(0, 42, width, 3);

  // Weathering streaks running down from each ledge
  for (const by of bands) {
    for (let x = 8; x < width - 6; x += 3) {
      const n = hash2(x, by, 9);
      if (n < 0.8) continue;
      const len = 3 + Math.floor((n - 0.8) * 60);
      ctx.fillStyle = n > 0.92 ? 'rgba(255, 190, 120, 0.16)' : 'rgba(60, 15, 30, 0.2)';
      ctx.fillRect(x, by + 1, 1, len);
    }
  }
  // Cracks
  for (let c = 0; c < 4; c++) {
    let cx = 60 + c * 38 + Math.floor(hash2(c, 1, 3) * 14);
    for (let cy = 46; cy < 112; cy++) {
      if (hash2(cx, cy, 17 + c) > 0.55) cx += hash2(cy, c, 4) > 0.5 ? 1 : -1;
      rect(ctx, cx, cy, 1, 1, 'rgba(40, 8, 24, 0.7)');
      if (hash2(cy, c, 6) > 0.8) rect(ctx, cx + 1, cy, 1, 1, 'rgba(255, 170, 110, 0.35)');
    }
  }
  // Rock speckle
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(hash2(i, 1, 21) * width);
    const yy = 44 + Math.floor(hash2(i, 2, 21) * 94);
    rect(ctx, x, yy, 1 + (i % 2), 1, i % 3 ? 'rgba(255, 200, 140, 0.25)' : 'rgba(50, 10, 30, 0.3)');
  }
  // Shadowed right face
  fillPoly(ctx, [[200, 30], [232, 58], [262, 140], [222, 140], [206, 46]], 'rgba(40, 10, 30, 0.45)');
  fillPoly(ctx, [[206, 46], [222, 140], [232, 140], [214, 50]], 'rgba(30, 6, 30, 0.25)');
  // Left edge catches the light
  rect(ctx, 21, 62, 1, 16, 'rgba(255, 190, 130, 0.45)');
  rect(ctx, 16, 80, 1, 18, 'rgba(255, 190, 130, 0.35)');
  ctx.restore();

  // Scree skirts at the foot
  fillPoly(ctx, [[0, 140], [8, 120], [26, 108], [48, 124], [74, 140]], '#9a4a34');
  fillPoly(ctx, [[0, 140], [8, 122], [22, 112], [30, 126], [40, 140]], '#c8744a');
  fillPoly(ctx, [[186, 140], [214, 118], [238, 106], [252, 122], [260, 140]], '#6a2c2c');
  fillPoly(ctx, [[220, 140], [238, 112], [252, 124], [260, 140]], '#4f2030');
  fillPoly(ctx, [[60, 140], [100, 130], [150, 128], [190, 140]], '#8c4030');
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash2(i, 7, 31) * width);
    const yy = 124 + Math.floor(hash2(i, 8, 31) * 16);
    const onRight = x > 200;
    rect(ctx, x, yy, 2 + (i % 2), 1 + (i % 2), i % 3 === 0 ? (onRight ? '#2e1428' : '#e4a070') : (onRight ? '#7a3a38' : '#a85a3c'));
  }
  rect(ctx, 0, 139, width, 1, 'rgba(30, 8, 30, 0.5)');
  return canvas;
}

// ---------------------------------------------------------------------------
// Dry shrub
// ---------------------------------------------------------------------------

/** Dry desert scrub: branching twigs, dead leaf flecks and a bit of sand */
export function createDryShrubSprite(): HTMLCanvasElement {
  const width = 48;
  const height = 30;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 25, 28, 20, 1, 'rgba(30, 14, 30, 0.35)');
  rect(ctx, 10, 28, 28, 2, '#b08a58');
  rect(ctx, 10, 28, 14, 1, '#e0bd82');
  rect(ctx, 26, 29, 10, 1, '#8c6a42');

  const tips: Array<[number, number]> = [];
  let counter = 0;
  const twig = (x: number, y: number, a: number, len: number, depth: number, pass: number): void => {
    const x2 = x + Math.cos(a) * len;
    const y2 = y - Math.sin(a) * len * 0.95;
    const colour = pass === 0 ? '#4a3420' : depth > 1 ? '#8a6a3a' : '#b8955a';
    pixelLine(ctx, x, y, x2, y2, colour, 1);
    if (pass === 0 && depth > 1) pixelLine(ctx, x + 1, y, x2 + 1, y2, colour, 1);
    if (depth === 0) {
      tips.push([Math.round(x2), Math.round(y2)]);
      return;
    }
    counter++;
    const spread = 0.42 + hash2(counter, 1, 4) * 0.3;
    twig(x2, y2, a + spread, len * 0.66, depth - 1, pass);
    twig(x2, y2, a - spread, len * 0.7, depth - 1, pass);
    if (depth > 1) twig(x, y, a + (hash2(counter, 2, 4) - 0.5) * 0.5, len * 0.6, depth - 2, pass);
  };
  for (let pass = 0; pass < 2; pass++) {
    counter = 0;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.14 + (i / 6) * 0.72);
      twig(24, 28, a, 8 + (i % 3) * 2, 2, pass);
    }
  }
  // Dead leaf flecks on twig ends
  tips.forEach(([x, y], i) => {
    const c = i % 3 === 0 ? '#e8cf8a' : i % 3 === 1 ? '#c9a964' : '#a8864a';
    rect(ctx, x, y, 2, 1, c);
    if (i % 2) rect(ctx, x, y - 1, 1, 1, '#f2dfa0');
  });
  // Tumbleweed tangle low in the middle
  ctx.strokeStyle = '#a8864a';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const x = 14 + Math.floor(hash2(i, 1, 8) * 20);
    const y = 16 + Math.floor(hash2(i, 2, 8) * 10);
    rect(ctx, x, y, 3, 1, i % 2 ? '#d1b377' : '#7a5c34');
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Joshua tree
// ---------------------------------------------------------------------------

function limb(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w1: number, w2: number): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const horiz = Math.abs(dx) > Math.abs(dy);
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;
    const w = Math.max(2, Math.round(w1 + (w2 - w1) * t));
    const n = hash2(s, Math.round(x1 + y1), 12);
    if (!horiz) {
      const x0 = Math.round(cx - w / 2);
      const yy = Math.round(cy);
      rect(ctx, x0, yy, w, 1, '#3a2418');
      rect(ctx, x0 + 1, yy, Math.max(1, w - 2), 1, n > 0.8 ? '#54382a' : '#6b4a35');
      rect(ctx, x0 + 1, yy, Math.max(1, Math.round((w - 2) / 3)), 1, n > 0.7 ? '#a07852' : '#8c6648');
    } else {
      const y0 = Math.round(cy - w / 2);
      const xx = Math.round(cx);
      rect(ctx, xx, y0, 1, w, '#3a2418');
      rect(ctx, xx, y0 + 1, 1, Math.max(1, w - 2), n > 0.8 ? '#54382a' : '#6b4a35');
      rect(ctx, xx, y0 + 1, 1, Math.max(1, Math.round((w - 2) / 3)), '#8c6648');
    }
  }
}

function daggerTuft(ctx: Ctx, cx: number, cy: number, r: number, seed: number): void {
  const n = 18;
  // Dead leaves hang beneath
  for (let i = 0; i < 5; i++) {
    const x = cx - 6 + i * 3;
    pixelLine(ctx, x, cy + 3, x + (i - 2), cy + 9 + (i % 2) * 2, i % 2 ? '#8a6a3a' : '#6a4e2c', 1);
  }
  const pass = (len: number, colour: string, size: number, filter: (a: number) => boolean): void => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash2(i, seed, 2) * 0.2;
      if (!filter(a)) continue;
      const l = (len * (0.75 + hash2(i, seed, 3) * 0.45));
      pixelLine(ctx, cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l * 0.85, colour, size);
    }
  };
  pass(r, '#24471a', 2, () => true);
  pass(r * 0.95, '#3d6a2a', 1, () => true);
  pass(r * 0.8, '#5a8a3c', 1, (a) => Math.cos(a) < 0.4);
  pass(r * 0.9, '#9bd05e', 1, (a) => Math.cos(a) < -0.3 && Math.sin(a) < 0.3);
  rect(ctx, cx - 2, cy - 2, 4, 4, '#24471a');
  rect(ctx, cx - 1, cy - 1, 2, 2, '#5a8a3c');
}

/** Spiky Joshua tree: barky limbs, dagger-leaf tufts and a skirt of dead leaves */
export function createJoshuaTreeSprite(): HTMLCanvasElement {
  const width = 110;
  const height = 150;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 60, 147, 36, 2, 'rgba(20, 8, 30, 0.38)');
  sandFoot(ctx, 56, 150, 28, 4, 14);

  // Far limbs first
  limb(ctx, 55, 84, 82, 50, 8, 6);
  limb(ctx, 82, 50, 92, 26, 6, 5);
  limb(ctx, 55, 92, 30, 56, 9, 6);
  limb(ctx, 30, 56, 22, 30, 6, 5);
  // Trunk with a flared base
  limb(ctx, 55, 150, 55, 80, 16, 11);
  limb(ctx, 55, 80, 58, 40, 8, 5);
  // Dead-leaf skirt along the upper trunk
  for (let i = 0; i < 16; i++) {
    const y = 84 + Math.floor(hash2(i, 1, 6) * 26);
    const side = i % 2 ? 1 : -1;
    const x = 55 + side * (3 + Math.floor(hash2(i, 2, 6) * 4));
    pixelLine(ctx, x, y, x + side * 4, y + 6 + (i % 3), i % 3 ? '#8a6a3a' : '#a8864a', 1);
  }
  // Bark scars
  for (let i = 0; i < 12; i++) {
    const y = 96 + Math.floor(hash2(i, 3, 6) * 50);
    rect(ctx, 50 + Math.floor(hash2(i, 4, 6) * 10), y, 2, 1, '#3a2418');
  }

  daggerTuft(ctx, 22, 28, 13, 1);
  daggerTuft(ctx, 92, 24, 13, 2);
  daggerTuft(ctx, 58, 38, 14, 3);
  daggerTuft(ctx, 31, 56, 8, 4);
  daggerTuft(ctx, 82, 49, 8, 5);
  rect(ctx, 46, 148, 24, 2, '#b08a58');
  rect(ctx, 46, 148, 12, 1, '#e0bd82');
  return canvas;
}

// ---------------------------------------------------------------------------
// Fan palm
// ---------------------------------------------------------------------------

/** Fan palm: ringed trunk, dead-frond skirt and a crown of ribbed fan leaves */
export function createFanPalmSprite(): HTMLCanvasElement {
  const width = 100;
  const height = 130;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 50;

  groundShadow(ctx, 54, 127, 24, 2, 'rgba(20, 8, 30, 0.4)');

  // Trunk
  for (let y = 58; y < height; y++) {
    const k = (y - 58) / (height - 58);
    const flare = k > 0.88 ? Math.round((k - 0.88) * 30) : 0;
    const w = 13 + Math.round(k * 3) + flare;
    const x0 = cx - Math.floor(w / 2);
    const ring = y % 5;
    for (let i = 0; i < w; i++) {
      const t = (i + 0.5) / w;
      let amt = cylAmt(t) * 0.9;
      if (ring === 0) amt -= 0.3;
      else if (ring === 1) amt += 0.08;
      const edge = i === 0 || i === w - 1;
      rect(ctx, x0 + i, y, 1, 1, edge ? '#2e1a10' : shadeHex('#7a4e30', amt));
    }
    if (hash2(y, 1, 9) > 0.6) rect(ctx, x0 + 2 + Math.floor(hash2(y, 2, 9) * (w - 5)), y, 1, 1, '#4a2e1c');
  }
  // Sand at the foot
  sandFoot(ctx, cx + 2, 130, 20, 3, 22);

  // Dead-frond skirt under the crown
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 62 + Math.floor(i / 2) * 3;
    const x = cx + side * 5;
    const len = 12 - Math.floor(i / 3) * 2;
    pixelLine(ctx, x, y, x + side * (4 + (i % 3)), y + len, i % 3 === 0 ? '#a8864a' : '#7a5c34', 2);
    pixelLine(ctx, x, y, x + side * (2 + (i % 3)), y + len - 1, '#c9a964', 1);
  }

  // Crown: fans, outer back fronds first
  const n = 15;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => {
    const ka = Math.abs(a - (n - 1) / 2) + (a % 2) * 2.5;
    const kb = Math.abs(b - (n - 1) / 2) + (b % 2) * 2.5;
    return kb - ka;
  });
  const px0 = cx;
  const py0 = 60;
  for (const i of order) {
    const a = Math.PI * (1.06 + (i / (n - 1)) * 0.88);
    const len = 40 + (i % 3) * 5 - Math.abs(Math.cos(a)) * 2;
    const side = -Math.cos(a); // +1 left, -1 right
    const back = i % 2 === 1;
    const amt = side * 0.2 - 0.04 - (back ? 0.14 : 0);
    const col = shadeHex('#1fa673', amt);
    const dark = shadeHex('#1fa673', amt - 0.3);
    const lite = shadeHex('#1fa673', amt + 0.28);
    const droop = Math.cos(a) ** 2 * 11;
    const tipAt = (da: number, l: number): [number, number] => [
      px0 + Math.cos(a + da) * l,
      py0 + Math.sin(a + da) * l * 0.9 + droop * (l / len) ** 2,
    ];
    const tl = tipAt(-0.2, len * 0.92);
    const tr = tipAt(0.2, len * 0.92);
    const tm = tipAt(0, len);
    fillPoly(ctx, [[px0, py0], tl, tm, tr], col);
    // Fingers: dark gaps radiating from the hub to the scalloped edge
    for (let f = -2; f <= 2; f++) {
      if (f === 0) continue;
      const [fx, fy] = tipAt(f * 0.085, len * 0.93);
      const [sx, sy] = tipAt(f * 0.03, len * 0.35);
      pixelLine(ctx, sx, sy, fx, fy, dark, 1);
    }
    // Midrib
    pixelLine(ctx, px0, py0, tm[0], tm[1], lite, 1);
    // Frayed tip
    rect(ctx, Math.round(tm[0]), Math.round(tm[1]), 1, 1, dark);
  }
  // Hub and fruit
  fillPoly(ctx, [[cx - 7, 56], [cx + 7, 56], [cx + 8, 64], [cx - 8, 64]], '#0d6e4a');
  rect(ctx, cx - 6, 56, 5, 2, '#1fa673');
  for (let i = 0; i < 6; i++) rect(ctx, cx - 5 + i * 2, 64 + (i % 2), 2, 2, i % 2 ? '#d98a2a' : '#b8671c');
  return canvas;
}

// ---------------------------------------------------------------------------
// Sea rock
// ---------------------------------------------------------------------------

/** Dark sea rocks with lit facets, wet highlights and surf foam round the base */
export function createSeaRockSprite(): HTMLCanvasElement {
  const width = 110;
  const height = 60;
  const [canvas, ctx] = createCanvas(width, height);

  const outline: Array<[number, number]> = [
    [4, 56], [10, 36], [18, 20], [28, 12], [40, 8], [52, 14], [60, 24], [66, 22], [72, 14], [84, 20],
    [96, 30], [102, 44], [106, 56],
  ];
  ctx.save();
  ctx.beginPath();
  outline.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, width, 0);
  g.addColorStop(0, '#4a3f78');
  g.addColorStop(0.5, '#342b55');
  g.addColorStop(1, '#221b3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // Lit facets
  fillPoly(ctx, [[18, 20], [28, 12], [40, 8], [48, 18], [30, 32], [14, 40]], '#5c4f8a');
  fillPoly(ctx, [[28, 12], [40, 8], [44, 14], [32, 20]], '#7f72b4');
  fillPoly(ctx, [[72, 14], [84, 20], [96, 30], [84, 32], [74, 24]], '#5c4f8a');
  fillPoly(ctx, [[72, 14], [82, 18], [76, 22]], '#7f72b4');
  // Shaded facets
  fillPoly(ctx, [[48, 18], [60, 24], [64, 56], [44, 56], [40, 36]], 'rgba(20, 12, 40, 0.4)');
  fillPoly(ctx, [[84, 32], [96, 30], [106, 56], [86, 56]], 'rgba(15, 8, 30, 0.45)');
  // Strata and cracks
  for (let i = 0; i < 7; i++) {
    const y = 18 + i * 6;
    const x0 = 8 + Math.floor(hash2(i, 1, 41) * 30);
    pixelLine(ctx, x0, y, x0 + 12 + Math.floor(hash2(i, 2, 41) * 24), y + 2 + (i % 2), 'rgba(15, 8, 30, 0.45)', 1);
  }
  pixelLine(ctx, 50, 26, 54, 40, 'rgba(10, 5, 25, 0.6)', 1);
  pixelLine(ctx, 88, 34, 92, 48, 'rgba(10, 5, 25, 0.6)', 1);
  // Wet highlights and speckle
  for (let i = 0; i < 40; i++) {
    const x = 8 + Math.floor(hash2(i, 1, 43) * 92);
    const y = 12 + Math.floor(hash2(i, 2, 43) * 40);
    rect(ctx, x, y, 1, 1, hash2(i, 3, 43) > 0.55 ? 'rgba(170, 160, 230, 0.4)' : 'rgba(10, 5, 25, 0.4)');
  }
  rect(ctx, 33, 11, 5, 1, '#d6f4ff');
  rect(ctx, 20, 21, 2, 2, '#bfe9ff');
  rect(ctx, 74, 16, 4, 1, '#d6f4ff');
  rect(ctx, 86, 24, 2, 1, '#bfe9ff');
  // Wet band near the waterline with algae
  rect(ctx, 0, 46, width, 6, 'rgba(10, 30, 50, 0.45)');
  for (let x = 6; x < 104; x += 4) {
    if (hash2(x, 5, 45) > 0.4) rect(ctx, x, 44 + (x % 3), 2, 2, '#2f6a50');
  }
  ctx.restore();

  // Surf foam: scalloped band with trailing streaks and droplets
  for (let x = 0; x < width; x += 2) {
    const n = hash2(x, 1, 47);
    const h = 3 + Math.floor(n * 4);
    rect(ctx, x, height - h - 2, 2, h + 2, '#f2fdff');
    if (n > 0.5) rect(ctx, x, height - h - 3, 2, 1, '#c8f4fb');
    rect(ctx, x, height - 3, 2, 3, n > 0.5 ? '#9be8f2' : '#c8f4fb');
  }
  rect(ctx, 0, height - 1, width, 1, '#6fd0e6');
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(hash2(i, 1, 49) * 108);
    const y = 44 + Math.floor(hash2(i, 2, 49) * 8);
    rect(ctx, x, y, 1 + (i % 2), 1, '#ffffff');
  }
  // Foam climbing the rock sides
  rect(ctx, 8, 46, 6, 3, '#f2fdff');
  rect(ctx, 14, 44, 3, 2, '#c8f4fb');
  rect(ctx, 94, 44, 8, 3, '#f2fdff');
  rect(ctx, 90, 42, 3, 2, '#c8f4fb');
  rect(ctx, 56, 48, 6, 3, '#f2fdff');
  return canvas;
}

// ---------------------------------------------------------------------------
// Sailboat
// ---------------------------------------------------------------------------

/** A sail as scanline spans: straight luff at xLuff, curved leech out to xTip at the foot */
function sail(
  ctx: Ctx,
  xLuff: number,
  top: number,
  foot: number,
  xTip: number,
  belly: number,
  base: string,
  stripe: { from: number; to: number; colour: string } | null,
): void {
  const dir = Math.sign(xTip - xLuff);
  for (let y = top; y <= foot; y++) {
    const t = (y - top) / (foot - top);
    const edge = xLuff + (xTip - xLuff) * t + dir * belly * Math.sin(Math.PI * t);
    const x0 = Math.round(Math.min(edge, xLuff));
    const x1 = Math.round(Math.max(edge, xLuff));
    const w = Math.max(1, x1 - x0);
    let c = base;
    if (stripe && y >= stripe.from && y < stripe.to) c = stripe.colour;
    // Lit towards the leech on the left sail's outer edge, shaded in the fold by the mast
    const seam = (y - top) % 9 === 0;
    const inner = Math.max(2, Math.round(w * 0.3));
    rect(ctx, x0, y, w, 1, seam ? shadeHex(c, -0.2) : c);
    if (dir < 0) {
      rect(ctx, x1 - inner, y, inner, 1, shadeHex(c, seam ? -0.3 : -0.14));
      rect(ctx, x0, y, 1, 1, shadeHex(c, -0.3));
    } else {
      rect(ctx, x0, y, inner, 1, shadeHex(c, seam ? -0.3 : -0.18));
      rect(ctx, x1 - 1, y, 1, 1, shadeHex(c, -0.35));
    }
  }
}

/** Sailboat: curved striped sails, rigging, pennant, hull with windows and a foamy waterline */
export function createSailboatSprite(): HTMLCanvasElement {
  const width = 90;
  const height = 110;
  const [canvas, ctx] = createCanvas(width, height);

  // Water reflection and wake behind the hull
  for (let i = 0; i < 5; i++) {
    const y = 103 + i;
    rect(ctx, 14 + i * 2 + (i % 2) * 3, y, 56 - i * 6, 1, i % 2 ? 'rgba(44, 246, 255, 0.28)' : 'rgba(255, 42, 133, 0.22)');
  }

  // Sails
  sail(ctx, 43, 10, 84, 10, 6, '#fff5ec', { from: 44, to: 51, colour: '#2cf6ff' });
  sail(ctx, 49, 22, 84, 78, 5, '#ff2a85', { from: 56, to: 61, colour: '#fff5ec' });
  // Boom and mast
  rect(ctx, 14, 84, 32, 2, '#3a3158');
  rect(ctx, 14, 84, 32, 1, '#5c4f8a');
  rect(ctx, 44, 4, 4, 84, '#3a3158');
  rect(ctx, 44, 4, 1, 84, '#7a6cb0');
  rect(ctx, 47, 4, 1, 84, '#241a3c');
  // Spreader and rigging
  rect(ctx, 37, 34, 18, 1, '#5c4f8a');
  pixelLine(ctx, 37, 34, 30, 86, 'rgba(217, 210, 238, 0.7)', 1);
  pixelLine(ctx, 55, 34, 62, 86, 'rgba(217, 210, 238, 0.7)', 1);
  pixelLine(ctx, 46, 4, 82, 88, 'rgba(217, 210, 238, 0.8)', 1);
  pixelLine(ctx, 45, 4, 8, 88, 'rgba(217, 210, 238, 0.6)', 1);
  // Pennant and masthead light
  fillPoly(ctx, [[48, 2], [60, 4], [48, 7]], '#ff2a85');
  rect(ctx, 48, 2, 8, 1, '#ff8fc0');
  rect(ctx, 44, 1, 4, 3, '#ffe96b');

  // Cabin
  rect(ctx, 50, 83, 16, 5, '#fff5ec');
  rect(ctx, 50, 83, 16, 1, '#ffffff');
  rect(ctx, 52, 85, 3, 2, '#1b0d29');
  rect(ctx, 57, 85, 3, 2, '#1b0d29');
  rect(ctx, 52, 85, 3, 1, '#6fd0e6');

  // Hull: dark shell, lit cyan topsides, pink boot stripe, white rail
  fillPoly(ctx, [[4, 88], [86, 88], [74, 102], [16, 102]], '#1b0d29');
  fillPoly(ctx, [[8, 89], [82, 89], [73, 99], [17, 99]], '#2cf6ff');
  fillPoly(ctx, [[8, 94], [80, 94], [76, 99], [17, 99]], '#1ab5c9');
  rect(ctx, 6, 88, 78, 2, '#fff5ec');
  rect(ctx, 6, 88, 38, 1, '#ffffff');
  rect(ctx, 16, 98, 58, 1, '#ff2a85');
  rect(ctx, 16, 99, 58, 1, '#c01c63');
  for (let i = 0; i < 7; i++) {
    rect(ctx, 20 + i * 8, 91, 3, 2, '#1b0d29');
    rect(ctx, 20 + i * 8, 91, 3, 1, '#3a3158');
  }
  // Bow pulpit and stern rail
  pixelLine(ctx, 82, 88, 80, 84, '#d9d2ee', 1);
  rect(ctx, 6, 84, 1, 4, '#d9d2ee');
  // Waterline foam
  for (let x = 8; x < 82; x += 3) {
    rect(ctx, x, 102 + (x % 2), 3, 2, '#f2fdff');
    rect(ctx, x + 1, 104, 2, 1, 'rgba(255, 255, 255, 0.6)');
  }
  rect(ctx, 2, 103, 8, 1, '#f2fdff');
  rect(ctx, 80, 103, 8, 1, '#f2fdff');
  return canvas;
}

// ---------------------------------------------------------------------------
// Lighthouse
// ---------------------------------------------------------------------------

/** Striped lighthouse: shaded tower, railing, glazed lamp with beams, door and rocky foot */
export function createLighthouseSprite(): HTMLCanvasElement {
  const width = 80;
  const height = 260;
  const [canvas, ctx] = createCanvas(width, height);

  // Light beams behind everything
  for (const side of [-1, 1]) {
    const xe = side < 0 ? 0 : 80;
    const g = ctx.createLinearGradient(40, 0, xe, 0);
    g.addColorStop(0, 'rgba(255, 245, 180, 0.55)');
    g.addColorStop(1, 'rgba(255, 233, 107, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(40, 38);
    ctx.lineTo(xe, 28);
    ctx.lineTo(xe, 50);
    ctx.closePath();
    ctx.fill();
  }

  // Rocky foot
  fillPoly(ctx, [[6, 260], [12, 248], [26, 240], [54, 240], [68, 248], [76, 260]], '#2a2345');
  fillPoly(ctx, [[6, 260], [12, 248], [26, 240], [36, 242], [24, 252], [18, 260]], '#5c4f8a');
  fillPoly(ctx, [[54, 240], [68, 248], [76, 260], [60, 260]], '#1b0d29');
  rect(ctx, 20, 242, 6, 1, '#7f72b4');

  // Tower
  const top = 60;
  const stripeH = 28;
  for (let y = top; y < 250; y++) {
    const t = (y - top) / (height - top);
    const w = Math.round(22 + t * 22);
    const x0 = 40 - Math.floor(w / 2);
    const pink = Math.floor((y - top) / stripeH) % 2 === 1;
    const base = pink ? '#ff2a85' : '#f8f3ff';
    const edgeStripe = (y - top) % stripeH === 0 ? -0.12 : 0;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      const edge = i === 0 || i === w - 1;
      rect(ctx, x0 + i, y, 1, 1, edge ? '#2a1740' : shadeHex(base, cylAmt(u) * (pink ? 0.9 : 0.55) + edgeStripe));
    }
  }
  // Stripe seams cast a thin shadow
  for (let y = top + stripeH; y < 250; y += stripeH) {
    const t = (y - top) / (height - top);
    const w = Math.round(22 + t * 22);
    rect(ctx, 40 - Math.floor(w / 2) + 1, y - 1, w - 2, 1, 'rgba(40, 20, 60, 0.3)');
  }
  // Slit windows
  for (const wy of [98, 154, 206]) {
    rect(ctx, 38, wy, 5, 9, '#1b0d29');
    rect(ctx, 39, wy + 1, 3, 7, '#ffe96b');
    rect(ctx, 39, wy + 1, 1, 7, '#fff5b0');
    rect(ctx, 37, wy - 1, 7, 1, '#2a1740');
  }
  // Door
  rect(ctx, 33, 228, 14, 14, '#2a1740');
  fillPoly(ctx, [[33, 228], [36, 224], [44, 224], [47, 228]], '#2a1740');
  rect(ctx, 35, 230, 10, 12, '#6a3a2a');
  fillPoly(ctx, [[35, 230], [37, 226], [43, 226], [45, 230]], '#6a3a2a');
  rect(ctx, 35, 230, 4, 12, '#8a4a34');
  rect(ctx, 42, 236, 1, 2, '#ffe96b');

  // Gallery slab and railing
  rect(ctx, 22, 54, 36, 8, '#1b0d29');
  rect(ctx, 22, 54, 36, 2, '#5c4f8a');
  rect(ctx, 24, 60, 32, 2, '#0d0618');
  rect(ctx, 21, 46, 38, 1, '#7f72b4');
  for (let x = 22; x <= 58; x += 4) rect(ctx, x, 47, 1, 7, '#3a3158');
  rect(ctx, 22, 50, 36, 1, '#3a3158');

  // Lamp room: glass panes and glazing bars
  rect(ctx, 28, 26, 24, 28, '#1b0d29');
  rect(ctx, 29, 27, 22, 26, '#ffe96b');
  rect(ctx, 31, 29, 18, 22, '#fff5b0');
  rect(ctx, 36, 33, 8, 14, '#ffffff');
  for (const x of [29, 34, 40, 46, 51]) rect(ctx, x - (x === 51 ? 1 : 0), 27, 1, 26, '#3a2a40');
  rect(ctx, 29, 38, 22, 1, '#3a2a40');
  rect(ctx, 29, 27, 22, 1, '#3a2a40');
  rect(ctx, 49, 27, 3, 26, 'rgba(120, 70, 20, 0.35)');
  // Dome roof with finial
  fillPoly(ctx, [[26, 27], [40, 9], [54, 27]], '#1b0d29');
  fillPoly(ctx, [[28, 26], [40, 11], [42, 26]], '#5c4f8a');
  fillPoly(ctx, [[42, 26], [40, 11], [52, 26]], '#2a1f48');
  rect(ctx, 39, 3, 2, 8, '#d9d2ee');
  rect(ctx, 38, 2, 4, 2, '#ff2a85');
  rect(ctx, 26, 26, 28, 2, '#3a3158');
  // Glow halo over the lamp
  const glow = ctx.createRadialGradient(40, 40, 2, 40, 40, 30);
  glow.addColorStop(0, 'rgba(255, 245, 180, 0.75)');
  glow.addColorStop(0.4, 'rgba(255, 233, 107, 0.35)');
  glow.addColorStop(1, 'rgba(255, 233, 107, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(8, 10, 64, 60);
  // Foam round the rocks
  for (let x = 6; x < 76; x += 2) {
    const n = hash2(x, 1, 51);
    rect(ctx, x, 257 - Math.floor(n * 3), 2, 3 + Math.floor(n * 3), n > 0.4 ? '#f2fdff' : '#c8f4fb');
  }
  return canvas;
}
