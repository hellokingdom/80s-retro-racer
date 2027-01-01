import type { DrawContext } from './pixiContext';

/**
 * 80s SEGA OutRun-style arcade HUD toolkit:
 * - Pre-baked single-canvas bitmap font atlas (condensed 6×9 chamfered arcade glyphs with
 *   thick solid black outlines, drop shadow, and vertical colour gradients) so every HUD
 *   character draws in one GPU batch via ctx.drawImage.
 * - Big 3D-beveled gold-orange numerals for the centre TIME counter and race countdown.
 * - Metallic chrome-beveled segmented LED tachometer bar (green → yellow → orange → red).
 */

export type HudPalette =
  | 'gold'
  | 'white'
  | 'cyan'
  | 'orange'
  | 'green'
  | 'pink'
  | 'purple'
  | 'red'
  | 'dim';

const PALETTE_ORDER: readonly HudPalette[] = [
  'gold',
  'white',
  'cyan',
  'orange',
  'green',
  'pink',
  'purple',
  'red',
  'dim',
];

type RGB = readonly [number, number, number];

const PALETTE_STOPS: Record<HudPalette, readonly [RGB, RGB, RGB]> = {
  gold: [
    [255, 252, 158],
    [255, 232, 0],
    [242, 156, 0],
  ],
  white: [
    [255, 255, 255],
    [242, 246, 255],
    [194, 210, 234],
  ],
  cyan: [
    [216, 255, 255],
    [66, 242, 255],
    [0, 178, 232],
  ],
  orange: [
    [255, 198, 52],
    [255, 108, 0],
    [214, 34, 0],
  ],
  green: [
    [214, 255, 156],
    [60, 255, 96],
    [0, 184, 56],
  ],
  pink: [
    [255, 214, 240],
    [255, 58, 156],
    [206, 0, 104],
  ],
  purple: [
    [242, 214, 255],
    [194, 112, 255],
    [132, 42, 224],
  ],
  red: [
    [255, 206, 206],
    [255, 56, 72],
    [186, 0, 24],
  ],
  dim: [
    [204, 200, 224],
    [144, 140, 168],
    [94, 90, 116],
  ],
};

/** Condensed 6×9 chamfered arcade glyphs (narrower widths for punctuation) */
export const GLYPHS: Record<string, readonly string[]> = {
  '0': ['.XXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXX.'],
  '1': ['..XX..', '.XXX..', 'XXXX..', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..', 'XXXXXX'],
  '2': ['.XXXX.', 'XX..XX', '....XX', '...XX.', '..XX..', '.XX...', 'XX....', 'XX..XX', 'XXXXXX'],
  '3': ['.XXXX.', 'XX..XX', '....XX', '..XXX.', '....XX', '....XX', '....XX', 'XX..XX', '.XXXX.'],
  '4': ['...XX.', '..XXX.', '.XXXX.', 'XX.XX.', 'XX.XX.', 'XXXXXX', '...XX.', '...XX.', '...XX.'],
  '5': ['XXXXXX', 'XX....', 'XX....', 'XXXXX.', '....XX', '....XX', '....XX', 'XX..XX', '.XXXX.'],
  '6': ['.XXXX.', 'XX..XX', 'XX....', 'XXXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXX.'],
  '7': ['XXXXXX', 'XX..XX', '....XX', '...XX.', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..'],
  '8': ['.XXXX.', 'XX..XX', 'XX..XX', '.XXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXX.'],
  '9': ['.XXXX.', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXXX', '....XX', '....XX', 'XX..XX', '.XXXX.'],
  A: ['.XXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XXXXXX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX'],
  B: ['XXXXX.', 'XX..XX', 'XX..XX', 'XXXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XXXXX.'],
  C: ['.XXXX.', 'XX..XX', 'XX....', 'XX....', 'XX....', 'XX....', 'XX....', 'XX..XX', '.XXXX.'],
  D: ['XXXX..', 'XX.XX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX.XX.', 'XXXX..'],
  E: ['XXXXXX', 'XX....', 'XX....', 'XXXXX.', 'XX....', 'XX....', 'XX....', 'XX....', 'XXXXXX'],
  F: ['XXXXXX', 'XX....', 'XX....', 'XXXXX.', 'XX....', 'XX....', 'XX....', 'XX....', 'XX....'],
  G: ['.XXXX.', 'XX..XX', 'XX....', 'XX....', 'XX.XXX', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXX.'],
  H: ['XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XXXXXX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX'],
  I: ['XXXX', '.XX.', '.XX.', '.XX.', '.XX.', '.XX.', '.XX.', '.XX.', 'XXXX'],
  J: ['..XXXX', '...XX.', '...XX.', '...XX.', '...XX.', '...XX.', 'XX.XX.', 'XX.XX.', '.XXX..'],
  K: ['XX..XX', 'XX.XX.', 'XXXX..', 'XXX...', 'XXX...', 'XXXX..', 'XX.XX.', 'XX..XX', 'XX..XX'],
  L: ['XX....', 'XX....', 'XX....', 'XX....', 'XX....', 'XX....', 'XX....', 'XX....', 'XXXXXX'],
  M: ['XX..XX', 'XXXXXX', 'XXXXXX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX'],
  N: ['XX..XX', 'XXX.XX', 'XXXXXX', 'XX.XXX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX'],
  O: ['.XXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXX.'],
  P: ['XXXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XXXXX.', 'XX....', 'XX....', 'XX....', 'XX....'],
  Q: ['.XXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX.XX.', '.XXX.X'],
  R: ['XXXXX.', 'XX..XX', 'XX..XX', 'XX..XX', 'XXXXX.', 'XX.XX.', 'XX..XX', 'XX..XX', 'XX..XX'],
  S: ['.XXXX.', 'XX..XX', 'XX....', '.XXXX.', '....XX', '....XX', '....XX', 'XX..XX', '.XXXX.'],
  T: ['XXXXXX', 'XXXXXX', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..'],
  U: ['XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXX.'],
  V: ['XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXX.', '..XX..'],
  W: ['XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX', 'XXXXXX', 'XXXXXX', 'XX..XX'],
  X: ['XX..XX', 'XX..XX', '.XXXX.', '..XX..', '..XX..', '..XX..', '.XXXX.', 'XX..XX', 'XX..XX'],
  Y: ['XX..XX', 'XX..XX', 'XX..XX', '.XXXX.', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..'],
  Z: ['XXXXXX', '....XX', '...XX.', '..XX..', '..XX..', '.XX...', 'XX....', 'XX....', 'XXXXXX'],
  ':': ['..', '..', 'XX', 'XX', '..', '..', 'XX', 'XX', '..'],
  '/': ['...XX', '..XX.', '..XX.', '..XX.', '.XX..', '.XX..', '.XX..', 'XX...', 'XX...'],
  '.': ['..', '..', '..', '..', '..', '..', '..', 'XX', 'XX'],
  '+': ['.....', '.....', '..X..', '..X..', 'XXXXX', '..X..', '..X..', '.....', '.....'],
  '-': ['....', '....', '....', '....', 'XXXX', '....', '....', '....', '....'],
  '!': ['XX', 'XX', 'XX', 'XX', 'XX', 'XX', '..', 'XX', 'XX'],
  '?': ['.XXXX.', 'XX..XX', '....XX', '...XX.', '..XX..', '..XX..', '......', '..XX..', '..XX..'],
  '[': ['XXX', 'XX.', 'XX.', 'XX.', 'XX.', 'XX.', 'XX.', 'XX.', 'XXX'],
  ']': ['XXX', '.XX', '.XX', '.XX', '.XX', '.XX', '.XX', '.XX', 'XXX'],
  '·': ['..', '..', '..', '..', 'XX', 'XX', '..', '..', '..'],
  '♪': ['..XXXX', '..XX.X', '..XX..', '..XX..', '..XX..', '.XXX..', 'XXXX..', 'XXXX..', '.XX...'],
  '♫': ['..XXXX', '..XX.X', '..XX.X', '..XX.X', '.XXXXX', 'XXXX.X', 'XXXX..', '.XX...', '......'],
  '◀': ['....XX', '...XXX', '..XXXX', '.XXXXX', 'XXXXXX', '.XXXXX', '..XXXX', '...XXX', '....XX'],
  '▶': ['XX....', 'XXX...', 'XXXX..', 'XXXXX.', 'XXXXXX', 'XXXXX.', 'XXXX..', 'XXX...', 'XX....'],
  '↑': ['..XX..', '.XXXX.', 'XXXXXX', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..'],
  '↓': ['..XX..', '..XX..', '..XX..', '..XX..', '..XX..', '..XX..', 'XXXXXX', '.XXXX.', '..XX..'],
  '…': ['......', '......', '......', '......', '......', '......', '......', 'X.X.X.', 'X.X.X.'],
  ',': ['..', '..', '..', '..', '..', '..', 'XX', 'XX', 'X.'],
  "'": ['XX', 'XX', 'X.', '..', '..', '..', '..', '..', '..'],
  '’': ['XX', 'XX', '.X', '..', '..', '..', '..', '..', '..'],
  '&': ['.XXX..', 'XX.XX.', 'XX.XX.', '.XXX..', 'XXX.XX', 'XX.XX.', 'XX..X.', 'XX.XXX', '.XXX.X'],
  '(': ['.XX', 'XX.', 'XX.', 'XX.', 'XX.', 'XX.', 'XX.', 'XX.', '.XX'],
  ')': ['XX.', '.XX', '.XX', '.XX', '.XX', '.XX', '.XX', '.XX', 'XX.'],
  '#': ['......', '.X..X.', 'XXXXXX', '.X..X.', '.X..X.', '.X..X.', 'XXXXXX', '.X..X.', '......'],
  '%': ['XX...X', 'XX..XX', '...XX.', '..XX..', '..XX..', '.XX...', 'XX....', 'X...XX', '....XX'],
  '•': ['..', '..', '..', 'XX', 'XX', '..', '..', '..', '..'],
  '©': ['.XXXX.', 'X....X', 'X.XX.X', 'X.X..X', 'X.X..X', 'X.XX.X', 'X....X', '.XXXX.', '......'],
  '▲': ['......', '......', '..XX..', '.XXXX.', 'XXXXXX', '......', '......', '......', '......'],
  '▼': ['......', '......', '......', 'XXXXXX', '.XXXX.', '..XX..', '......', '......', '......'],
  ' ': ['...', '...', '...', '...', '...', '...', '...', '...', '...'],
};

const CHARS = Object.keys(GLYPHS);
const BIG_CHARS = '0123456789:.GO!'.split('');

const BASE_SCALE = 2;
const BASE_PAD = 2;
const CELL_W = 6 * BASE_SCALE + BASE_PAD * 2 + 2; // 18px
const CELL_H = 9 * BASE_SCALE + BASE_PAD * 2 + 2; // 24px

const BIG_SCALE = 4;
const BIG_PAD = 3;
const BIG_CELL_W = 6 * BIG_SCALE + BIG_PAD * 2 + 2; // 32px
const BIG_CELL_H = 9 * BIG_SCALE + BIG_PAD * 2 + 2; // 44px

interface GlyphSlot {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  advance: number;
}

interface FontAtlas {
  canvas: HTMLCanvasElement;
  rows: Record<HudPalette, Map<string, GlyphSlot>>;
  big: Map<string, GlyphSlot>;
}

let cachedAtlas: FontAtlas | null = null;

function lerpRgb(stops: readonly [RGB, RGB, RGB], t: number): RGB {
  const c = Math.max(0, Math.min(1, t));
  const [a, b, u] = c < 0.5 ? [stops[0], stops[1], c * 2] : [stops[1], stops[2], (c - 0.5) * 2];
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

function paintGlyph(
  data: Uint8ClampedArray,
  atlasW: number,
  ox: number,
  oy: number,
  bitmap: readonly string[],
  scale: number,
  pad: number,
  stops: readonly [RGB, RGB, RGB],
  beveled: boolean,
): { sw: number; sh: number; advance: number } {
  const gh = bitmap.length;
  const gw = bitmap[0].length;
  const bw = gw * scale;
  const bh = gh * scale;
  const mw = bw + pad * 2 + 1;
  const mh = bh + pad * 2 + 1;

  const mask = new Uint8Array(mw * mh);
  for (let ry = 0; ry < gh; ry++) {
    const row = bitmap[ry];
    for (let rx = 0; rx < gw; rx++) {
      if (row[rx] !== 'X') continue;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          mask[(pad + ry * scale + sy) * mw + (pad + rx * scale + sx)] = 1;
        }
      }
    }
  }

  // Dilated black outline + 1px bottom-right arcade drop shadow
  const outline = new Uint8Array(mw * mh);
  const r2 = pad * pad + 1;
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      if (!mask[y * mw + x]) continue;
      for (let dy = -pad; dy <= pad; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= mh) continue;
        for (let dx = -pad; dx <= pad; dx++) {
          if (dx * dx + dy * dy > r2) continue;
          const nx = x + dx;
          if (nx >= 0 && nx < mw) outline[ny * mw + nx] = 1;
        }
      }
    }
  }
  const withDrop = new Uint8Array(outline);
  for (let y = 1; y < mh; y++) {
    for (let x = 1; x < mw; x++) {
      if (outline[(y - 1) * mw + (x - 1)]) withDrop[y * mw + x] = 1;
    }
  }

  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const idx = y * mw + x;
      const dst = ((oy + y) * atlasW + (ox + x)) * 4;
      if (mask[idx]) {
        const t = (y - pad) / Math.max(1, bh - 1);
        let col: RGB;
        if (beveled) {
          const topEdge = y < 2 || !mask[(y - 1) * mw + x] || !mask[(y - 2) * mw + x];
          const botEdge = y + 2 >= mh || !mask[(y + 1) * mw + x] || !mask[(y + 2) * mw + x];
          const leftEdge = x < 1 || !mask[y * mw + (x - 1)];
          if (topEdge || leftEdge) {
            col = [255, 252, 176];
          } else if (botEdge) {
            col = [196, 36, 0];
          } else {
            col = lerpRgb(
              [
                [255, 232, 64],
                [255, 152, 0],
                [224, 50, 0],
              ],
              t,
            );
          }
        } else {
          col = lerpRgb(stops, t);
        }
        data[dst] = col[0];
        data[dst + 1] = col[1];
        data[dst + 2] = col[2];
        data[dst + 3] = 255;
      } else if (withDrop[idx]) {
        data[dst] = 0;
        data[dst + 1] = 0;
        data[dst + 2] = 0;
        data[dst + 3] = 255;
      }
    }
  }

  return { sw: mw, sh: mh, advance: bw + scale };
}

function getAtlas(): FontAtlas {
  if (cachedAtlas) return cachedAtlas;

  const regularW = CHARS.length * CELL_W;
  const bigW = BIG_CHARS.length * BIG_CELL_W;
  const atlasW = Math.max(regularW, bigW);
  const atlasH = PALETTE_ORDER.length * CELL_H + BIG_CELL_H;

  // (Workers have no document: the loading screen draws in one)
  const canvas =
    typeof document === 'undefined' ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement) : document.createElement('canvas');
  canvas.width = atlasW;
  canvas.height = atlasH;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Could not create arcade HUD font atlas');
  const img = g.createImageData(atlasW, atlasH);
  const data = img.data;

  const rows = {} as Record<HudPalette, Map<string, GlyphSlot>>;
  PALETTE_ORDER.forEach((pal, rowIdx) => {
    const map = new Map<string, GlyphSlot>();
    const stops = PALETTE_STOPS[pal];
    const oy = rowIdx * CELL_H;
    CHARS.forEach((ch, colIdx) => {
      const ox = colIdx * CELL_W;
      const res = paintGlyph(data, atlasW, ox, oy, GLYPHS[ch], BASE_SCALE, BASE_PAD, stops, false);
      map.set(ch, { sx: ox, sy: oy, ...res });
    });
    rows[pal] = map;
  });

  const big = new Map<string, GlyphSlot>();
  const bigOy = PALETTE_ORDER.length * CELL_H;
  BIG_CHARS.forEach((ch, colIdx) => {
    const ox = colIdx * BIG_CELL_W;
    const res = paintGlyph(
      data,
      atlasW,
      ox,
      bigOy,
      GLYPHS[ch] ?? GLYPHS[' '],
      BIG_SCALE,
      BIG_PAD,
      PALETTE_STOPS.gold,
      true,
    );
    big.set(ch, { sx: ox, sy: bigOy, ...res });
  });

  g.putImageData(img, 0, 0);
  cachedAtlas = { canvas, rows, big };
  return cachedAtlas;
}

/** Measures the pixel width of a string rendered with `drawArcadeText` at `scale` (1.0 = ~18px tall). */
export function measureArcadeText(text: string, scale = 1): number {
  const map = getAtlas().rows.white;
  const space = map.get(' ')!;
  let w = 0;
  for (const ch of text.toUpperCase()) {
    const slot = map.get(ch) ?? space;
    w += slot.advance * scale;
  }
  return w;
}

/**
 * Draws crisp SEGA OutRun-style outlined gradient arcade text using the single batched font atlas.
 * `scale = 1` renders ~18px tall glyphs (matching the main SCORE / SPEED / STAGE HUD rows).
 * Returns the X coordinate immediately after the drawn string (when `align === 'left'`).
 */
export function drawArcadeText(
  ctx: DrawContext,
  text: string,
  x: number,
  y: number,
  palette: HudPalette,
  scale = 1,
  align: 'left' | 'center' | 'right' = 'left',
): number {
  const atlas = getAtlas();
  const map = atlas.rows[palette];
  const space = map.get(' ')!;
  const upper = text.toUpperCase();

  let pen = x;
  if (align !== 'left') {
    const total = measureArcadeText(upper, scale);
    pen = align === 'center' ? x - total / 2 : x - total;
  }

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const padOffset = BASE_PAD * scale;
  for (const ch of upper) {
    const slot = map.get(ch) ?? space;
    if (ch !== ' ') {
      ctx.drawImage(
        atlas.canvas,
        slot.sx,
        slot.sy,
        slot.sw,
        slot.sh,
        Math.round(pen - padOffset),
        Math.round(y - padOffset),
        Math.round(slot.sw * scale),
        Math.round(slot.sh * scale),
      );
    }
    pen += slot.advance * scale;
  }
  ctx.imageSmoothingEnabled = prevSmooth;
  return pen;
}

/**
 * Draws big 3D-beveled gold-orange arcade numerals (for the centre TIME display and countdown).
 * `scale = 1` renders ~36px tall digits.
 */
export function drawBigArcadeDigits(
  ctx: DrawContext,
  text: string,
  x: number,
  y: number,
  scale = 1,
  align: 'left' | 'center' | 'right' = 'center',
): number {
  const atlas = getAtlas();
  const big = atlas.big;
  const fallback = big.get('0')!;
  const upper = text.toUpperCase();

  let total = 0;
  for (const ch of upper) {
    total += (big.get(ch)?.advance ?? fallback.advance) * scale;
  }
  let pen = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const padOffset = BIG_PAD * scale;
  for (const ch of upper) {
    const slot = big.get(ch);
    if (slot) {
      ctx.drawImage(
        atlas.canvas,
        slot.sx,
        slot.sy,
        slot.sw,
        slot.sh,
        Math.round(pen - padOffset),
        Math.round(y - padOffset),
        Math.round(slot.sw * scale),
        Math.round(slot.sh * scale),
      );
      pen += slot.advance * scale;
    } else {
      pen += fallback.advance * 0.5 * scale;
    }
  }
  ctx.imageSmoothingEnabled = prevSmooth;
  return pen;
}

/**
 * Draws the metallic chrome-beveled 22-segment green → yellow → orange → red LED tachometer
 * bar beneath SPEED, matching the classic OutRun / arcade cockpit gauge.
 */
export function drawTachometerBar(
  ctx: DrawContext,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  boosting: boolean,
  time: number,
): void {
  // Outer black border + metallic silver bevel bezel
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#9aa6ba';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  // Top & left chrome highlight
  ctx.fillStyle = '#eef4ff';
  ctx.fillRect(x + 1, y + 1, w - 2, 1);
  ctx.fillRect(x + 1, y + 1, 1, h - 2);
  // Bottom & right dark steel bevel
  ctx.fillStyle = '#4e586e';
  ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
  ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
  // Inner dark recess
  ctx.fillStyle = '#12151e';
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);

  const segs = 22;
  const innerX = x + 4;
  const innerW = w - 8;
  const segStep = innerW / segs;
  const clamped = Math.max(0, Math.min(1, ratio));
  const litCount = boosting ? segs : Math.round(clamped * segs);
  const boostFlash = boosting && Math.floor(time * 20) % 2 === 0;

  for (let i = 0; i < segs; i++) {
    const sx = Math.round(innerX + i * segStep);
    const sw = Math.max(2, Math.round(innerX + (i + 1) * segStep) - sx - 1);
    const f = i / (segs - 1);

    let r: number;
    let g: number;
    let b = 0;
    if (f < 0.35) {
      const u = f / 0.35;
      r = Math.round(u * 112);
      g = 234;
    } else if (f < 0.65) {
      const u = (f - 0.35) / 0.3;
      r = Math.round(112 + u * 143);
      g = Math.round(234 + u * 10);
    } else if (f < 0.82) {
      const u = (f - 0.65) / 0.17;
      r = 255;
      g = Math.round(244 - u * 156);
    } else {
      r = 250;
      g = 26;
    }

    if (i < litCount) {
      if (boostFlash) {
        r = Math.min(255, r + 60);
        g = Math.min(255, g + 60);
        b = 80;
      }
      const hi = `rgb(${Math.min(255, r + 45)}, ${Math.min(255, g + 45)}, ${Math.min(255, b + 35)})`;
      const mid = `rgb(${r}, ${g}, ${b})`;
      const lo = `rgb(${Math.round(r * 0.72)}, ${Math.round(g * 0.72)}, ${Math.round(b * 0.72)})`;
      ctx.fillStyle = hi;
      ctx.fillRect(sx, y + 4, sw, 3);
      ctx.fillStyle = mid;
      ctx.fillRect(sx, y + 7, sw, Math.max(1, h - 12));
      ctx.fillStyle = lo;
      ctx.fillRect(sx, y + h - 5, sw, 1);
    } else {
      // Unlit dormant LED cell (dark crimson on redline, dark green/amber on lower segments)
      ctx.fillStyle = `rgb(${Math.max(18, Math.round(r * 0.28))}, ${Math.max(14, Math.round(g * 0.2))}, 14)`;
      ctx.fillRect(sx, y + 4, sw, h - 8);
    }
  }
}

/**
 * Draws a compact chrome-beveled arcade gauge bar (used for Groove meter and Drift/Turbo charge).
 */
export function drawMiniChromeBar(
  ctx: DrawContext,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  fillColour: string,
  ticks?: readonly number[],
): void {
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#9aa6ba';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#eef4ff';
  ctx.fillRect(x + 1, y + 1, w - 2, 1);
  ctx.fillStyle = '#4e586e';
  ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
  ctx.fillStyle = '#141624';
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

  const innerW = w - 4;
  const fillW = Math.round(innerW * Math.max(0, Math.min(1, ratio)));
  if (fillW > 0) {
    ctx.fillStyle = fillColour;
    ctx.fillRect(x + 2, y + 2, fillW, h - 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(x + 2, y + 2, fillW, 2);
  }
  if (ticks) {
    ctx.fillStyle = '#000000';
    for (const t of ticks) {
      if (t > 0 && t < 1) ctx.fillRect(x + 2 + Math.round(innerW * t), y + 2, 1, h - 4);
    }
  }
}
