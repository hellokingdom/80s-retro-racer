/**
 * Shared drawing helpers for the generated sprites (see sprites.ts and the files in
 * sprites/). Everything is drawn once at startup onto small canvases.
 */

export function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D rendering context for sprite generation');
  }
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

export function fillPoly(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<[number, number]>,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(Math.round(points[i][0]), Math.round(points[i][1]));
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * A leafy clump instead of a smooth circle: a ragged outline of pointed leaf tufts, a few
 * of them hanging lower at the bottom edge, so crowns read as foliage, not clouds.
 */
export function fillLeafClump(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  const tufts = Math.max(8, Math.round(r * 0.45));
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < tufts * 2; i++) {
    const a = (i / (tufts * 2)) * Math.PI * 2;
    // Deterministic jitter so every copy of a sprite is the same
    const n = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233 + i * 37.719) * 43758.5453) % 1;
    const tip = i % 2 === 0;
    let rad = r * (tip ? 0.98 + n * 0.1 : 0.86 + n * 0.08);
    // Tufts droop a little on the underside
    if (tip && Math.sin(a) > 0.35) rad *= 1.05;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.92]);
  }
  fillPoly(ctx, pts, color);
}

/** A recolour: hue turn in degrees, then saturation and lightness multipliers (greensOnly: leaves only) */
export type Tint = [hue: number, sat: number, light: number, greensOnly?: boolean];

/** Copy of a sprite with every pixel's colour shifted (alpha kept). Done once at startup. */
export function tintSprite(src: HTMLCanvasElement, [hue, sat, light, greensOnly]: Tint): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let l = (max + min) / 2;
    const c = max - min;
    let h = 0, sl = 0;
    if (c > 0) {
      sl = c / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
      h *= 60;
    }
    // Leaves only: trunks, flowers and outlines keep their colour
    if (greensOnly && !(c > 0.05 && h >= 70 && h <= 200)) continue;
    h = (h + hue + 360) % 360;
    sl = Math.min(1, sl * sat);
    l = Math.min(1, l * light);
    const c2 = (1 - Math.abs(2 * l - 1)) * sl;
    const x = c2 * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c2 / 2;
    const [r2, g2, b2] = h < 60 ? [c2, x, 0] : h < 120 ? [x, c2, 0] : h < 180 ? [0, c2, x] : h < 240 ? [0, x, c2] : h < 300 ? [x, 0, c2] : [c2, 0, x];
    d[i] = Math.round((r2 + m) * 255);
    d[i + 1] = Math.round((g2 + m) * 255);
    d[i + 2] = Math.round((b2 + m) * 255);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Night glow for buildings: while a building sprite is drawn, its lit windows are noted here
 * (see glowRect), then baked into a second sprite of soft halos. At night the renderer draws
 * that one over the building additively, so the glow costs one extra drawImage per building.
 */
export interface GlowRect { x: number; y: number; w: number; h: number; colour: string }
let glowSink: GlowRect[] | null = null;
export function glowRect(x: number, y: number, w: number, h: number, colour: string): void {
  glowSink?.push({ x, y, w, h, colour });
}

/** Starts noting lit windows and neon for one sprite (see glowRect) */
export function beginGlow(): void {
  glowSink = [];
}

/** Stops noting and returns what was noted since beginGlow */
export function endGlow(): GlowRect[] {
  const rects = glowSink ?? [];
  glowSink = null;
  return rects;
}

/** Drops noted glow that fails `keep` (e.g. lights in a part of the sprite that was cut away) */
export function filterGlow(keep: (r: GlowRect) => boolean): void {
  if (glowSink) glowSink = glowSink.filter(keep);
}

/** Soft halos and bright cores for the noted lit windows, on a transparent sprite the size of the building */
export function bakeGlow(width: number, height: number, rects: GlowRect[]): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(width, height);
  for (const r of rects) {
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const reach = Math.max(r.w, r.h) * 1.1 + 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(r.w / reach, 0.6) * 1.1, Math.max(r.h / reach, 0.6) * 1.1);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    halo.addColorStop(0, r.colour);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = halo;
    ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = r.colour;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  return canvas;
}

export const WINDOW_PATTERNS = 7;
export function windowLit(pattern: number, row: number, col: number): boolean {
  const h = Math.abs(Math.sin((row * 12.9898 + col * 78.233) * 3.1) * 43758.5453) % 1;
  switch (pattern % WINDOW_PATTERNS) {
    case 1: return (row + col) % 2 === 0; // checkerboard
    case 2: return col % 2 === 0; // lit columns
    case 3: return row % 2 === 0; // lit floors
    case 4: return h > 0.18; // nearly all lit
    case 5: return h > 0.62; // sparse, late at night
    case 6: return (row + col) % 3 !== 0; // diagonal gaps
    default: return (row * 5 + col) % 3 !== 0;
  }
}

/** Hex colour lightened (amt > 0) or darkened (amt < 0) by up to 1 */
export function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)),
  );
  return `rgb(${ch[0]}, ${ch[1]}, ${ch[2]})`;
}

/** Stable 0..1 hash for pixel texture */
export function hash2(x: number, y: number, seed: number): number {
  return Math.abs(Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453) % 1;
}

/** Neon tube: the bright tube with a white-hot core, noted for the night glow */
export function neonTube(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = w > 2 && h > 2 ? '#ffffff' : shadeHex(c, 0.55);
  if (w > 2 && h > 2) ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  else if (w > h) ctx.fillRect(x + 1, y, w - 2, h);
  else ctx.fillRect(x, y + 1, w, h - 2);
  // Glow in short pieces: one long rect would make one huge halo over the whole facade
  const STEP = 8;
  if (w >= h) for (let gx = x; gx < x + w; gx += STEP) glowRect(gx, y, Math.min(STEP, x + w - gx), h, c);
  else for (let gy = y; gy < y + h; gy += STEP) glowRect(x, gy, w, Math.min(STEP, y + h - gy), c);
}

/** Wall grain: small per-pixel brightness changes on light opaque pixels (outlines and dark glass stay crisp) */
export function stuccoGrain(ctx: CanvasRenderingContext2D, width: number, height: number, seed: number): void {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      if (d[p + 3] === 0 || d[p] + d[p + 1] + d[p + 2] < 240) continue;
      const n = (hash2(x, y, seed) - 0.5) * 14;
      d[p] = Math.max(0, Math.min(255, d[p] + n));
      d[p + 1] = Math.max(0, Math.min(255, d[p + 1] + n));
      d[p + 2] = Math.max(0, Math.min(255, d[p + 2] + n));
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** One-pixel-wide line of square dots from (x0, y0) to (x1, y1), `size` pixels thick */
export function pixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  colour: string,
  size = 1,
): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  ctx.fillStyle = colour;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), size, size);
  }
}

/**
 * A palm frond: a solid leafy band arching out from the crown (dx, dy, sagging by `droop`
 * towards the tip) and tapering to a point, with leaflets hanging from its underside, a darker
 * lower edge and a light midrib along the top.
 */
export function drawPalmFrond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  droop: number,
  colour: string,
  leafLen: number,
): void {
  const STEPS = 17;
  const dark = shadeHex(colour, -0.32);
  const light = shadeHex(colour, 0.35);
  for (let s = 0; s <= STEPS; s++) {
    const t = s / STEPS;
    const x = Math.round(cx + dx * t);
    const y = Math.round(cy + dy * t + t * t * droop);
    const th = Math.max(2, Math.round((1 - t * 0.78) * 7));
    // Leaflets hanging below, longest mid-frond, swept back from the tip
    if (s > 2 && s % 2 === 0) {
      const l = Math.round(leafLen * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 2);
      const back = dx > 0 ? -1 : 1;
      pixelLine(ctx, x + 1, y + th, x + 1 + back * Math.round(l * 0.35), y + th + l, dark, 2);
      pixelLine(ctx, x + 3, y + th - 1, x + 3 - back * Math.round(l * 0.2), y + th + l - 2, colour, 1);
    }
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, th + 3, th);
    ctx.fillStyle = dark;
    ctx.fillRect(x, y + th - 1, th + 3, 1);
    if (t < 0.85) {
      ctx.fillStyle = light;
      ctx.fillRect(x + 1, y, th + 1, 1);
    }
  }
}

/** Chrome lettering: a gradient from sky to horizon, a dark drop shadow and a bright top edge */
export function chromeText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  top: string,
  bottom: string,
  align: CanvasTextAlign = 'center',
): void {
  ctx.font = `italic bold ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#12081f';
  ctx.fillText(text, x + 1, y + 1);
  const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  g.addColorStop(0, top);
  g.addColorStop(0.5, '#ffffff');
  g.addColorStop(0.55, bottom);
  g.addColorStop(1, shadeHex(bottom, 0.4));
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
}

/** Striped sunset sun, the classic outrun emblem */
export function stripedSun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, cut: string): void {
  const g = ctx.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, '#fff275');
  g.addColorStop(1, '#ff5a8a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cut;
  for (let k = 0; k < 4; k++) ctx.fillRect(x - r, Math.round(y + 1 + k * (r / 4)), r * 2, 1 + Math.floor(k / 2));
}

