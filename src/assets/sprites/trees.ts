/**
 * Forest trees: pine, cypress, jacaranda, banyan, birch, autumn maple, umbrella pine.
 * Light comes from the upper left. Everything is deterministic (hash2) and pixel-crisp.
 *
 * Tint notes: leaves of the pine, cypress, banyan, birch and umbrella pine stay inside hue
 * 70-200 so the greensOnly tints (green shades and autumn) recolour them; bark, cones and
 * shadows sit outside that range and keep their colour.
 */
import { createCanvas, fillPoly, hash2, pixelLine } from '../spriteKit';

type Ctx = CanvasRenderingContext2D;

/** Colour ramps, darkest to lightest */
const GREEN = ['#04281f', '#083d30', '#0e5b43', '#157a58', '#1f9d6e', '#34c98a', '#6fe8ac', '#b4fbd2'];
const PINE_GREEN = ['#03231c', '#073a2e', '#0d5640', '#13744f', '#1d9764', '#32c283', '#6be6a6', '#aef8cd'];
const UMBRELLA_GREEN = ['#06281d', '#0c4231', '#14634a', '#1d8160', '#2ba37a', '#4cc896', '#86e8bb', '#c4fbdd'];
const BIRCH_GREEN = ['#124a28', '#1c6a36', '#2c8a44', '#44aa54', '#62cc66', '#86e884', '#aef8a0', '#d2ffc0'];
const JACARANDA = ['#2e0a35', '#4e1052', '#7a1a78', '#a82a9a', '#d046b4', '#f070c8', '#ffa6dd', '#ffd6f0'];
const MAPLE = ['#4a0f1a', '#7a1a1e', '#a8281f', '#d04024', '#ee6a2a', '#ff9a3a', '#ffc45a', '#ffe390'];

/** Soft cast shadow on the ground (translucent, not green, so tints leave it alone) */
function groundShadow(ctx: Ctx, cx: number, y: number, rx: number, ry: number, alpha = 0.4): void {
  ctx.fillStyle = `rgba(10, 4, 24, ${alpha})`;
  for (let dy = -ry; dy <= ry; dy++) {
    const hw = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2));
    ctx.fillRect(cx - hw, y + dy, hw * 2, 1);
  }
}

/** A ragged leafy ellipse: pointed tufts round the rim, a few drooping at the bottom */
function leafBlob(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, colour: string, seed: number): void {
  const tufts = Math.max(8, Math.round(Math.max(rx, ry) * 0.45));
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < tufts * 2; i++) {
    const a = (i / (tufts * 2)) * Math.PI * 2;
    const n = hash2(i, cx + cy, seed);
    const tip = i % 2 === 0;
    let f = tip ? 0.98 + n * 0.1 : 0.84 + n * 0.1;
    if (tip && Math.sin(a) > 0.35) f *= 1.05;
    pts.push([cx + Math.cos(a) * rx * f, cy + Math.sin(a) * ry * f * 0.94]);
  }
  fillPoly(ctx, pts, colour);
}

interface Blob { x: number; y: number; rx: number; ry: number; l: number }
const blob = (x: number, y: number, rx: number, ry: number, l: number): Blob => ({ x, y, rx, ry, l });

/**
 * One layered clump of foliage: dark rim, mid body, sunlit upper-left, leaf speckles lit by
 * where they sit on the clump, shaded notches along the underside and bright leaf tips on
 * the upper-left rim. `l` is the ramp level of the darkest layer (depth: back = low).
 */
function foliageBlob(ctx: Ctx, b: Blob, ramp: readonly string[], seed: number): void {
  const { x, y, rx, ry, l } = b;
  const ci = (i: number): string => ramp[Math.max(0, Math.min(ramp.length - 1, i))];
  leafBlob(ctx, x, y, rx, ry, ci(l), seed);
  leafBlob(ctx, x - rx * 0.08, y - ry * 0.1, rx * 0.86, ry * 0.84, ci(l + 1), seed + 1);
  leafBlob(ctx, x - rx * 0.24, y - ry * 0.28, rx * 0.56, ry * 0.54, ci(l + 2), seed + 2);
  const n = Math.round((rx * ry) / 9) + 4;
  for (let i = 0; i < n; i++) {
    const a = hash2(i, x, seed + y) * Math.PI * 2;
    const rad = Math.sqrt(hash2(i, y, seed + x)) * 0.92;
    const u = Math.cos(a) * rad;
    const v = Math.sin(a) * rad;
    const px = Math.round(x + u * rx);
    const py = Math.round(y + v * ry);
    const light = -(u * 0.6 + v * 0.8);
    const k = Math.round(1.6 + light * 2.4);
    ctx.fillStyle = ci(l + k);
    ctx.fillRect(px, py, 2, 1);
    if (k >= 3) ctx.fillRect(px + 1, py - 1, 1, 1);
    else if (k <= 0) ctx.fillRect(px, py + 1, 2, 1);
  }
  // Shadowed gaps along the underside
  const gaps = Math.max(2, Math.round(rx / 3));
  for (let i = 0; i < gaps; i++) {
    const a = (0.12 + hash2(i, x, seed + 9) * 0.76) * Math.PI;
    ctx.fillStyle = ci(l - 1);
    ctx.fillRect(Math.round(x + Math.cos(a) * rx * 0.88), Math.round(y + Math.sin(a) * ry * 0.8), 2, 2);
  }
  // Bright leaf tips catching the light on the upper-left rim
  const tips = Math.max(2, Math.round(rx / 4));
  for (let i = 0; i < tips; i++) {
    const a = (1.05 + hash2(i, y, seed + 5) * 0.6) * Math.PI;
    ctx.fillStyle = ci(l + 4);
    ctx.fillRect(Math.round(x + Math.cos(a) * rx * 0.8), Math.round(y + Math.sin(a) * ry * 0.8), 2, 1);
  }
}

interface BarkPalette { out: string; dark: string; mid: string; light: string; hi: string; crack: string }

const BROWN_BARK: BarkPalette = { out: '#24120c', dark: '#43271a', mid: '#6a3e2a', light: '#8e5a3e', hi: '#b27a54', crack: '#2e1810' };

/**
 * A trunk drawn row by row: outline, body, sunlit left, shaded right, and vertical bark
 * cracks. `xc` is the centre and `w` the width at each row.
 */
function trunkRows(
  ctx: Ctx,
  y0: number,
  y1: number,
  xc: (y: number) => number,
  w: (y: number) => number,
  pal: BarkPalette,
  seed: number,
  cracks = true,
): void {
  for (let y = y0; y < y1; y++) {
    const ww = Math.max(3, Math.round(w(y)));
    const x0 = Math.round(xc(y) - ww / 2);
    ctx.fillStyle = pal.out;
    ctx.fillRect(x0 - 1, y, ww + 2, 1);
    ctx.fillStyle = pal.mid;
    ctx.fillRect(x0, y, ww, 1);
    const lit = Math.max(1, Math.round(ww * 0.34));
    ctx.fillStyle = pal.light;
    ctx.fillRect(x0, y, lit, 1);
    ctx.fillStyle = pal.hi;
    ctx.fillRect(x0, y, Math.max(1, Math.round(ww * 0.14)), 1);
    const shade = Math.max(1, Math.round(ww * 0.28));
    ctx.fillStyle = pal.dark;
    ctx.fillRect(x0 + ww - shade, y, shade, 1);
    if (cracks) {
      for (let c = 1; c < ww - 1; c++) {
        const h = hash2(c + x0 * 0.1, Math.floor(y / 6), seed);
        if (h > 0.82) {
          ctx.fillStyle = pal.crack;
          ctx.fillRect(x0 + c, y, 1, 1);
        } else if (h < 0.05 && c < ww - shade) {
          ctx.fillStyle = pal.hi;
          ctx.fillRect(x0 + c, y, 1, 1);
        }
      }
    }
  }
}

/** A branch: a thick dark line with a lit upper edge */
function branch(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, size: number, pal: BarkPalette): void {
  pixelLine(ctx, x0 - 1, y0 + 1, x1 - 1, y1 + 1, pal.out, size + 1);
  pixelLine(ctx, x0, y0, x1, y1, pal.mid, size);
  pixelLine(ctx, x0, y0, x1, y1, pal.light, Math.max(1, size - 2));
}

// ---------------------------------------------------------------------------
// Pine
// ---------------------------------------------------------------------------

/** Outline of one drooping pine tier: jagged sides and a scalloped lower edge with hanging branch tips */
function pineTierPts(cx: number, top: number, base: number, hw: number, seed: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [[cx, top]];
  const n = Math.max(4, Math.round((base - top) / 4));
  for (let k = 1; k < n; k++) {
    const t = k / n;
    const jag = k % 2 === 0 ? 1 + Math.round(hash2(k, seed, 3) * 2) : -1;
    pts.push([cx + hw * t + jag, top + (base - top) * t]);
  }
  const m = Math.max(3, Math.round(hw / 3));
  for (let i = 0; i <= m; i++) {
    const x = cx + hw - (i * 2 * hw) / m;
    pts.push([x, i % 2 === 0 ? base + 2 : base - 3]);
  }
  for (let k = n - 1; k >= 1; k--) {
    const t = k / n;
    const jag = k % 2 === 0 ? 1 + Math.round(hash2(k, seed, 4) * 2) : -1;
    pts.push([cx - hw * t - jag, top + (base - top) * t]);
  }
  return pts;
}

export function createPineSprite(): HTMLCanvasElement {
  const width = 72;
  const height = 160;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 36;
  const R = PINE_GREEN;

  groundShadow(ctx, cx, height - 3, 26, 3);
  // Trunk with a root flare at the foot
  trunkRows(ctx, 110, height - 1, () => cx, (y) => 12 + Math.max(0, y - 148) * 0.8, BROWN_BARK, 11);
  ctx.fillStyle = BROWN_BARK.out;
  ctx.fillRect(cx - 10, height - 2, 20, 1);
  ctx.fillStyle = BROWN_BARK.mid;
  ctx.fillRect(cx - 9, height - 2, 18, 1);
  // Shadow of the lowest tier on the trunk
  ctx.fillStyle = 'rgba(8, 2, 14, 0.5)';
  ctx.fillRect(cx - 6, 126, 12, 10);

  const tiers = [
    { y: 124, halfW: 32, h: 28 },
    { y: 102, halfW: 28, h: 27 },
    { y: 81, halfW: 24, h: 26 },
    { y: 61, halfW: 20, h: 25 },
    { y: 42, halfW: 15, h: 24 },
    { y: 24, halfW: 10, h: 22 },
  ];
  tiers.forEach((t, ti) => {
    const top = t.y - t.h;
    const seed = 20 + ti * 7;
    fillPoly(ctx, pineTierPts(cx, top, t.y, t.halfW, seed), R[0]);
    fillPoly(ctx, pineTierPts(cx - 1, top + 2, t.y - 3, t.halfW - 4, seed + 1), R[2]);
    // Sunlit left flank
    fillPoly(ctx, [[cx - 1, top + 3], [cx - Math.round(t.halfW * 0.78), t.y - 5], [cx - 2, t.y - 4]], R[4]);
    fillPoly(ctx, [[cx - 2, top + 5], [cx - Math.round(t.halfW * 0.5), t.y - 8], [cx - 3, t.y - 8]], R[5]);
    // Shaded right flank
    fillPoly(ctx, [[cx + 2, top + 8], [cx + Math.round(t.halfW * 0.8), t.y - 3], [cx + 3, t.y - 3]], R[1]);
    // Needle sprays: strokes sweeping out and down from the centre
    const count = Math.round((t.halfW * t.h) / 14);
    for (let i = 0; i < count; i++) {
      const f = 0.2 + hash2(i, seed, 1) * 0.78;
      const y = Math.round(top + t.h * f);
      const reach = t.halfW * f - 3;
      const sx = (hash2(i, seed, 2) * 2 - 1) * reach;
      const x = Math.round(cx + sx);
      const dir = sx < 0 ? -1 : 1;
      const k = sx < -reach * 0.2 ? 5 : sx > reach * 0.3 ? 1 : 3;
      pixelLine(ctx, x, y, x + dir * 4, y + 2, R[k]);
      if (k === 5) ctx.fillRect(x - dir, y - 1, 1, 1);
    }
    // Dark seams under each layer of branches
    ctx.fillStyle = R[0];
    for (let i = 0; i < 4; i++) {
      const f = 0.35 + i * 0.16;
      const y = Math.round(top + t.h * f);
      const half = Math.round(t.halfW * f) - 4;
      pixelLine(ctx, cx - half, y + 2, cx - 1, y, R[1]);
      pixelLine(ctx, cx + 1, y, cx + half, y + 2, R[0]);
    }
  });
  // Pine cones hanging from the lower tiers
  const cones: Array<[number, number]> = [[16, 128], [55, 126], [24, 106], [47, 104], [30, 86]];
  for (const [x, y] of cones) {
    ctx.fillStyle = '#2a140c';
    ctx.fillRect(x - 1, y - 1, 4, 6);
    ctx.fillStyle = '#6a3a1e';
    ctx.fillRect(x, y, 2, 4);
    ctx.fillStyle = '#a8683a';
    ctx.fillRect(x, y, 1, 2);
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Cypress
// ---------------------------------------------------------------------------

export function createCypressSprite(): HTMLCanvasElement {
  const width = 44;
  const height = 196;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 22;
  const R = GREEN;

  groundShadow(ctx, cx, height - 3, 15, 3);
  trunkRows(ctx, 156, height - 1, () => cx, (y) => 8 + Math.max(0, y - 186) * 1.0, BROWN_BARK, 5);
  ctx.fillStyle = 'rgba(8, 2, 14, 0.5)';
  ctx.fillRect(cx - 4, 164, 8, 8);

  // Flame-shaped column built from overlapping tufts, upper tufts behind lower ones
  const profile: Array<[number, number]> = [[6, 1], [24, 5], [46, 8], [72, 11], [100, 13], [128, 15], [152, 16], [168, 14]];
  const halfAt = (y: number): number => {
    for (let i = 1; i < profile.length; i++) {
      if (y <= profile[i][0]) {
        const [ya, ha] = profile[i - 1];
        const [yb, hb] = profile[i];
        return ha + ((hb - ha) * (y - ya)) / (yb - ya);
      }
    }
    return profile[profile.length - 1][1];
  };
  const blobs: Blob[] = [blob(cx, 12, 3, 8, 1)];
  for (let y = 22, i = 0; y <= 166; y += 8, i++) {
    const hw = halfAt(y);
    const lvl = 1 + Math.round(hash2(i, 3, 8));
    blobs.push(blob(cx - hw * 0.5, y + hash2(i, 1, 8) * 3, hw * 0.55 + 1, 8, lvl));
    blobs.push(blob(cx + hw * 0.5, y + 3 + hash2(i, 2, 8) * 3, hw * 0.55 + 1, 8, lvl - 1 < 0 ? 0 : lvl - 1));
    blobs.push(blob(cx, y + 2, hw * 0.6, 8, lvl));
  }
  blobs.forEach((b, i) => foliageBlob(ctx, b, R, 40 + i));
  // Long flame strokes running up the column
  for (let i = 0; i < 46; i++) {
    const y = 14 + Math.round(hash2(i, 5, 6) * 150);
    const hw = halfAt(y) - 2;
    const sx = (hash2(i, 6, 6) * 2 - 1) * hw;
    const x = Math.round(cx + sx);
    const k = sx < -hw * 0.25 ? 5 : sx > hw * 0.2 ? 1 : 3;
    pixelLine(ctx, x, y, x + (sx < 0 ? 1 : -1), y - 5, R[k]);
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Jacaranda
// ---------------------------------------------------------------------------

export function createJacarandaSprite(): HTMLCanvasElement {
  const width = 124;
  const height = 156;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 62;
  const R = JACARANDA;
  const bark: BarkPalette = { out: '#1f1016', dark: '#3a2128', mid: '#5c3a40', light: '#80545a', hi: '#a07076', crack: '#241018' };

  groundShadow(ctx, cx, height - 3, 42, 4);
  // Fallen petals on the ground
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 1, 9) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * (8 + hash2(i, 2, 9) * 38));
    const py = height - 4 + Math.round(Math.sin(a) * 3);
    ctx.fillStyle = i % 3 === 0 ? '#ffa6dd' : i % 3 === 1 ? '#f070c8' : '#d046b4';
    ctx.fillRect(px, py, 2, 1);
  }

  // Back mass of the canopy
  const back: Blob[] = [
    blob(30, 68, 26, 22, 0), blob(94, 68, 26, 22, 0), blob(62, 52, 36, 30, 0),
    blob(40, 46, 24, 22, 0), blob(84, 46, 24, 22, 0),
  ];
  back.forEach((b, i) => foliageBlob(ctx, b, R, 60 + i));

  // Forked trunk with bark texture, its limbs showing under the canopy
  trunkRows(ctx, 84, height - 1, (y) => 62 + (y - 84) * -0.02, (y) => 12 + Math.max(0, y - 140) * 0.9, bark, 7);
  branch(ctx, 58, 100, 34, 72, 6, bark);
  branch(ctx, 66, 100, 90, 72, 6, bark);
  branch(ctx, 62, 92, 60, 66, 5, bark);
  branch(ctx, 46, 82, 30, 84, 3, bark);
  branch(ctx, 78, 82, 96, 86, 3, bark);
  ctx.fillStyle = 'rgba(8, 2, 14, 0.5)';
  ctx.fillRect(54, 100, 16, 6);

  // Mid and sunlit blossom clusters
  const front: Blob[] = [
    blob(34, 60, 22, 18, 1), blob(90, 60, 22, 18, 1), blob(62, 42, 30, 24, 1),
    blob(44, 38, 20, 17, 2), blob(80, 38, 20, 17, 1),
    blob(58, 30, 18, 14, 2), blob(38, 44, 14, 12, 3), blob(82, 44, 14, 12, 2),
    blob(52, 24, 10, 8, 3), blob(72, 32, 9, 8, 3), blob(34, 54, 9, 8, 3),
  ];
  front.forEach((b, i) => foliageBlob(ctx, b, R, 80 + i));
  // Individual blossoms: bright florets over the clusters
  for (let i = 0; i < 70; i++) {
    const a = hash2(i, 4, 3) * Math.PI * 2;
    const rad = Math.sqrt(hash2(i, 5, 3));
    const x = Math.round(62 + Math.cos(a) * rad * 50);
    const y = Math.round(44 + Math.sin(a) * rad * 30);
    const lit = x < 62 - rad * 10 + 10 && y < 52;
    ctx.fillStyle = lit ? '#fff0fa' : '#ffb8e6';
    ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = lit ? '#ff9ad0' : '#c03c9e';
    ctx.fillRect(x + 1, y + 1, 1, 1);
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Banyan
// ---------------------------------------------------------------------------

export function createBanyanSprite(): HTMLCanvasElement {
  const width = 136;
  const height = 164;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 68;
  const R = GREEN;
  const bark: BarkPalette = { out: '#1e120c', dark: '#3c2418', mid: '#5f3e2c', light: '#82583e', hi: '#a8795a', crack: '#26150d' };

  groundShadow(ctx, cx, height - 3, 56, 4);

  // Back canopy
  const back: Blob[] = [
    blob(34, 72, 28, 20, 0), blob(102, 72, 28, 20, 0), blob(68, 58, 38, 28, 0), blob(18, 78, 14, 11, 0), blob(118, 78, 14, 11, 0),
  ];
  back.forEach((b, i) => foliageBlob(ctx, b, R, 100 + i));

  // Aerial roots hanging from the canopy, twisted, one or two thick as pillars
  const roots: Array<[number, number, number, number]> = [
    [43, 84, 3, 74], [50, 90, 3, 66], [89, 86, 3, 70], [96, 92, 2, 62], [28, 88, 2, 52], [108, 90, 2, 54], [76, 96, 2, 56],
  ];
  roots.forEach(([x, y0, wd, len], i) => {
    for (let j = 0; j < len; j++) {
      const x1 = x + Math.round(Math.sin(j * 0.22 + i * 1.7) * 1.6);
      const y1 = y0 + j;
      const flare = j > len - 8 ? Math.round((j - (len - 8)) * 0.4) : 0;
      ctx.fillStyle = bark.out;
      ctx.fillRect(x1 - 1 - flare, y1, wd + 2 + flare * 2, 1);
      ctx.fillStyle = bark.mid;
      ctx.fillRect(x1 - flare, y1, wd + flare * 2, 1);
      ctx.fillStyle = bark.light;
      ctx.fillRect(x1 - flare, y1, 1, 1);
      if (wd > 2) {
        ctx.fillStyle = bark.dark;
        ctx.fillRect(x1 + wd - 1 + flare, y1, 1, 1);
      }
    }
  });
  // Main trunk: buttressed foot spreading into ground roots
  trunkRows(ctx, 84, height - 1, () => cx, (y) => 20 + Math.max(0, y - 140) * 1.1, bark, 3);
  const buttress = (dir: number): void => {
    for (let j = 0; j < 22; j++) {
      const y = 142 + j;
      const x = cx + dir * (10 + Math.round(j * 0.9 + Math.sin(j * 0.4) * 1.2));
      ctx.fillStyle = bark.out;
      ctx.fillRect(dir > 0 ? x - 2 : x - 3, y, 6, 1);
      ctx.fillStyle = dir > 0 ? bark.dark : bark.mid;
      ctx.fillRect(dir > 0 ? x - 1 : x - 2, y, 4, 1);
    }
  };
  buttress(-1);
  buttress(1);
  ctx.fillStyle = 'rgba(8, 2, 14, 0.5)';
  ctx.fillRect(cx - 12, 94, 24, 6);
  // Limbs reaching into the canopy
  branch(ctx, cx - 6, 92, 40, 74, 5, bark);
  branch(ctx, cx + 6, 92, 98, 74, 5, bark);

  // Mid and sunlit foliage
  const front: Blob[] = [
    blob(36, 65, 24, 17, 1), blob(100, 65, 24, 17, 1), blob(68, 48, 34, 26, 1),
    blob(48, 42, 22, 18, 2), blob(88, 44, 20, 17, 2), blob(66, 32, 22, 17, 3), blob(54, 30, 12, 10, 4),
    blob(24, 74, 12, 9, 1), blob(112, 74, 12, 9, 1),
  ];
  front.forEach((b, i) => foliageBlob(ctx, b, R, 120 + i));
  return canvas;
}

// ---------------------------------------------------------------------------
// Birch
// ---------------------------------------------------------------------------

export function createBirchSprite(): HTMLCanvasElement {
  const width = 80;
  const height = 210;
  const [canvas, ctx] = createCanvas(width, height);
  const R = BIRCH_GREEN;
  const bark: BarkPalette = { out: '#2a2433', dark: '#a49cba', mid: '#e6e2ee', light: '#f6f3fb', hi: '#ffffff', crack: '#8a82a0' };
  const lean = (y: number): number => 40.5 + Math.sin(((210 - y) / 140) * Math.PI * 0.9) * 2;

  groundShadow(ctx, 40, height - 3, 24, 3);
  // Thin back branches, then the crown's back mass
  const bBark: BarkPalette = { ...bark, mid: '#d8d3e4', light: '#eceaf4' };
  branch(ctx, 41, 100, 22, 74, 2, bBark);
  branch(ctx, 41, 90, 60, 62, 2, bBark);
  const back: Blob[] = [blob(40, 62, 27, 22, 0), blob(24, 76, 14, 11, 0), blob(58, 74, 15, 11, 0), blob(26, 50, 18, 15, 0), blob(54, 46, 20, 16, 0)];
  back.forEach((b, i) => foliageBlob(ctx, b, R, 140 + i));

  trunkRows(ctx, 66, height - 1, lean, (y) => 8 + Math.max(0, y - 198) * 0.35, bark, 13, false);
  // Dark bark marks (lenticels), wider on the shaded side, plus knots where branches left
  for (let y = 74; y < 204; y += 5) {
    const h = hash2(y, 2, 13);
    if (h < 0.35) continue;
    const xc = lean(y);
    const len = 2 + Math.round(h * 4);
    const x = Math.round(xc - 4 + hash2(y, 3, 13) * (8 - len));
    ctx.fillStyle = '#2a2433';
    ctx.fillRect(x, y, len, 1);
    if (h > 0.7) ctx.fillRect(x + 1, y + 1, Math.max(1, len - 2), 1);
  }
  for (const ky of [96, 128, 160, 184]) {
    const xc = Math.round(lean(ky));
    ctx.fillStyle = '#2a2433';
    ctx.fillRect(xc - 2, ky, 4, 3);
    ctx.fillStyle = '#6a627c';
    ctx.fillRect(xc - 1, ky + 1, 2, 1);
  }
  ctx.fillStyle = 'rgba(8, 2, 14, 0.4)';
  ctx.fillRect(34, 100, 14, 5);

  // Front crown
  const front: Blob[] = [
    blob(40, 64, 26, 20, 1), blob(26, 50, 18, 15, 2), blob(54, 46, 20, 16, 2), blob(40, 30, 20, 16, 3),
    blob(24, 76, 14, 10, 1), blob(58, 74, 15, 10, 1), blob(34, 22, 9, 8, 4),
  ];
  front.forEach((b, i) => foliageBlob(ctx, b, R, 160 + i));
  // Drooping leaf strands along the lower rim
  for (let i = 0; i < 22; i++) {
    const x = 12 + Math.round(hash2(i, 1, 4) * 56);
    const rel = (x - 40) / 28;
    const y = 74 + Math.round((1 - rel * rel) * 6) + Math.round(hash2(i, 2, 4) * 6);
    const len = 3 + Math.round(hash2(i, 3, 4) * 6);
    const k = x < 38 ? 4 : 2;
    pixelLine(ctx, x, y, x + (i % 2 ? 1 : -1), y + len, R[k]);
    ctx.fillStyle = R[k + 1];
    ctx.fillRect(x - 1, y + len - 1, 2, 2);
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Autumn maple
// ---------------------------------------------------------------------------

export function createAutumnMapleSprite(): HTMLCanvasElement {
  const width = 150;
  const height = 190;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 75;
  const R = MAPLE;
  const bark: BarkPalette = { out: '#1e0f0a', dark: '#3a2016', mid: '#5a3424', light: '#7e5038', hi: '#a37050', crack: '#26130c' };

  groundShadow(ctx, cx, height - 3, 50, 4);
  // Drifts of fallen leaves round the foot
  for (let i = 0; i < 46; i++) {
    const a = hash2(i, 1, 21) * Math.PI * 2;
    const rad = 6 + hash2(i, 2, 21) * 44;
    const px = Math.round(cx + Math.cos(a) * rad);
    const py = height - 4 + Math.round(Math.sin(a) * 3);
    ctx.fillStyle = R[2 + (i % 4)];
    ctx.fillRect(px, py, 2, 1);
    if (i % 3 === 0) ctx.fillRect(px + 1, py - 1, 1, 1);
  }

  const back: Blob[] = [
    blob(75, 84, 46, 34, 0), blob(42, 76, 30, 24, 0), blob(108, 74, 32, 24, 0), blob(75, 46, 36, 28, 0),
  ];
  back.forEach((b, i) => foliageBlob(ctx, b, R, 180 + i));

  trunkRows(ctx, 96, height - 1, () => cx, (y) => 14 + Math.max(0, y - 170) * 0.7, bark, 17);
  // Root flare and limbs
  trunkRows(ctx, 178, height - 1, () => cx, (y) => 14 + (y - 170) * 1.0, bark, 18);
  branch(ctx, cx - 4, 118, 50, 92, 6, bark);
  branch(ctx, cx + 4, 112, 102, 88, 6, bark);
  branch(ctx, cx, 108, 74, 66, 5, bark);
  branch(ctx, 58, 106, 36, 100, 3, bark);
  branch(ctx, 94, 102, 118, 96, 3, bark);
  ctx.fillStyle = 'rgba(8, 2, 14, 0.5)';
  ctx.fillRect(cx - 8, 124, 16, 8);

  const front: Blob[] = [
    blob(75, 80, 44, 28, 1), blob(44, 70, 30, 22, 2), blob(106, 68, 32, 22, 1), blob(75, 42, 36, 26, 2),
    blob(50, 42, 22, 17, 3), blob(100, 38, 22, 17, 3), blob(75, 20, 18, 12, 4), blob(32, 88, 16, 11, 1), blob(118, 86, 16, 11, 1),
  ];
  front.forEach((b, i) => foliageBlob(ctx, b, R, 200 + i));
  // A few falling leaves under the crown
  for (let i = 0; i < 9; i++) {
    const x = 36 + Math.round(hash2(i, 1, 22) * 78);
    const y = 120 + Math.round(hash2(i, 2, 22) * 46);
    ctx.fillStyle = R[3 + (i % 3)];
    ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = R[2];
    ctx.fillRect(x + 1, y + 1, 1, 1);
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Umbrella pine
// ---------------------------------------------------------------------------

export function createUmbrellaPineSprite(): HTMLCanvasElement {
  const width = 190;
  const height = 210;
  const [canvas, ctx] = createCanvas(width, height);
  const R = UMBRELLA_GREEN;
  const bark: BarkPalette = { out: '#26120c', dark: '#52301e', mid: '#7a4630', light: '#a2603f', hi: '#c88458', crack: '#2e180e' };
  const xc = (y: number): number => 95 + ((210 - y) / 140) * 3;

  groundShadow(ctx, 95, height - 3, 36, 4);
  trunkRows(ctx, 66, height - 1, xc, (y) => 10 + ((210 - y) / 140) * 2 + Math.max(0, y - 196) * 0.8, bark, 31);
  // Plated bark: short horizontal ridges across the trunk
  for (let y = 80; y < 200; y += 6) {
    const h = hash2(y, 1, 31);
    const x = Math.round(xc(y) - 4 + h * 5);
    ctx.fillStyle = bark.crack;
    ctx.fillRect(x, y + 2, 3 + Math.round(h * 2), 1);
    ctx.fillStyle = bark.hi;
    ctx.fillRect(x - 1, y + 1, 2, 1);
  }
  // Boughs fanning out into the crown
  branch(ctx, 98, 110, 140, 72, 6, bark);
  branch(ctx, 94, 100, 52, 76, 5, bark);
  branch(ctx, 96, 88, 82, 62, 4, bark);
  branch(ctx, 99, 84, 120, 62, 4, bark);
  branch(ctx, 120, 90, 160, 86, 3, bark);
  branch(ctx, 72, 90, 34, 88, 3, bark);

  // Flat pads of needles, back and low ones dark, upper ones sunlit
  const pads: Blob[] = [];
  [[25, 82], [60, 84], [95, 86], [130, 84], [165, 82]].forEach(([x, y], i) => pads.push(blob(x, y, 25, 13, i % 2 ? 0 : 1)));
  [[16, 70], [50, 70], [88, 72], [124, 72], [160, 70]].forEach(([x, y], i) => pads.push(blob(x, y + (i % 2) * 2, 26, 12, 1)));
  [[36, 60], [76, 60], [116, 60], [152, 58]].forEach(([x, y], i) => pads.push(blob(x, y, 28, 13, 1 + (i % 2))));
  [[56, 48], [96, 46], [134, 48]].forEach(([x, y]) => pads.push(blob(x, y, 28, 13, 2)));
  [[76, 36], [114, 36]].forEach(([x, y]) => pads.push(blob(x, y, 24, 10, 3)));
  pads.forEach((b, i) => foliageBlob(ctx, b, R, 220 + i));
  // Needle tufts hanging off the underside
  for (let i = 0; i < 30; i++) {
    const x = 14 + Math.round(hash2(i, 1, 6) * 162);
    const y = 86 + Math.round(hash2(i, 2, 6) * 8 - Math.abs(x - 95) * 0.04);
    pixelLine(ctx, x, y, x + (i % 2 ? 1 : -1), y + 3 + (i % 4), R[x < 90 ? 3 : 1]);
  }
  return canvas;
}
