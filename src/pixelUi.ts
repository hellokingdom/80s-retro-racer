import { GLYPHS, drawArcadeText, measureArcadeText, type HudPalette } from './engine/arcadeHud';
import type { DrawContext } from './engine/pixiContext';

/**
 * Pixel-art UI kit for the menu screens (main menu, options, car select, music select and
 * the course map), in the style of an 80s Sega arcade cabinet like OutRun.
 *
 * Everything is drawn on a grid of "art pixels". Offscreen canvases are drawn at art
 * resolution (one canvas pixel per art pixel) and scaled up with nearest sampling; the
 * helpers that take a `px` argument draw straight onto a bigger context with each art pixel
 * `px` screen units wide. Only fillRect is used, so the same code works on the PixiJS
 * context and on a plain 2D canvas.
 */

/** Game-screen units per art pixel on the 960x540 game screen */
export const ART_PX = 2;

/** The palette: a dusk OutRun sky and neon trim */
export const PAL = {
  ink: '#0b0418',
  night: '#140a2e',
  panel: '#1c0f3c',
  panelHi: '#2b1757',
  panelLo: '#120826',
  pink: '#ff2a85',
  pinkHi: '#ff7ab8',
  pinkLo: '#a3135a',
  cyan: '#2cf6ff',
  cyanHi: '#b8fdff',
  cyanLo: '#1477a8',
  gold: '#ffd23f',
  orange: '#ff7a3d',
  white: '#f3eaff',
  grey: '#8a83a8',
  greyLo: '#4a4466',
  green: '#3cff7a',
  red: '#ff3848',
} as const;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  // (Workers have no document: the loading screen draws in one)
  const c =
    typeof document === 'undefined' ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement) : document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

type Fill = (x: number, y: number, w: number, h: number, colour: string) => void;
const filler = (g: DrawContext, px: number): Fill => (x, y, w, h, colour) => {
  if (w <= 0 || h <= 0) return;
  g.fillStyle = colour;
  g.fillRect(Math.round(x) * px, Math.round(y) * px, Math.round(w) * px, Math.round(h) * px);
};

/** 2x2 ordered dither: fills `colour` over every other pixel (checkerboard) of a rect */
export function ditherRect(g: DrawContext, x: number, y: number, w: number, h: number, colour: string, px = 1, offset = 0): void {
  g.fillStyle = colour;
  for (let j = 0; j < h; j++) {
    // Parity from the absolute position, so neighbouring dithered shapes line up into one checkerboard
    for (let i = (x + y + j + offset) & 1; i < w; i += 2) g.fillRect((x + i) * px, (y + j) * px, px, px);
  }
}

export interface PanelStyle {
  /** Neon trim colour (and its light and dark shades for the bevel) */
  trim?: readonly [string, string, string];
  fill?: string;
  /** Fill drawn as horizontal scanlines (darker every other row) */
  scanlines?: boolean;
}

export const TRIM_CYAN = [PAL.cyan, PAL.cyanHi, PAL.cyanLo] as const;
export const TRIM_PINK = [PAL.pink, PAL.pinkHi, PAL.pinkLo] as const;
export const TRIM_GOLD = [PAL.gold, '#fff2a8', '#c46a00'] as const;

/**
 * A chunky arcade window: black outline with clipped corners, a two-tone bevelled neon trim
 * and a dark fill. Coordinates are in art pixels.
 */
export function drawPanel(g: DrawContext, x: number, y: number, w: number, h: number, style: PanelStyle = {}, px = 1): void {
  const f = filler(g, px);
  const [trim, hi, lo] = style.trim ?? TRIM_CYAN;
  const fill = style.fill ?? 'rgba(20, 10, 46, 0.9)';
  // Outline with the corner pixels knocked off
  f(x + 2, y, w - 4, 1, PAL.ink);
  f(x + 2, y + h - 1, w - 4, 1, PAL.ink);
  f(x, y + 2, 1, h - 4, PAL.ink);
  f(x + w - 1, y + 2, 1, h - 4, PAL.ink);
  f(x + 1, y + 1, 1, 1, PAL.ink);
  f(x + w - 2, y + 1, 1, 1, PAL.ink);
  f(x + 1, y + h - 2, 1, 1, PAL.ink);
  f(x + w - 2, y + h - 2, 1, 1, PAL.ink);
  // Trim: light on the top and left, dark on the bottom and right
  f(x + 2, y + 1, w - 4, 1, hi);
  f(x + 1, y + 2, 1, h - 4, hi);
  f(x + 2, y + h - 2, w - 4, 1, lo);
  f(x + w - 2, y + 2, 1, h - 4, lo);
  f(x + 2, y + 2, w - 4, 1, trim);
  f(x + 2, y + h - 3, w - 4, 1, trim);
  f(x + 2, y + 3, 1, h - 6, trim);
  f(x + w - 3, y + 3, 1, h - 6, trim);
  // Inner black line, then the fill
  f(x + 3, y + 3, w - 6, 1, PAL.ink);
  f(x + 3, y + h - 4, w - 6, 1, PAL.ink);
  f(x + 3, y + 4, 1, h - 8, PAL.ink);
  f(x + w - 4, y + 4, 1, h - 8, PAL.ink);
  f(x + 4, y + 4, w - 8, h - 8, fill);
  if (style.scanlines) {
    for (let j = y + 5; j < y + h - 4; j += 2) f(x + 4, j, w - 8, 1, 'rgba(0, 0, 0, 0.22)');
  }
}

/** A small keycap-style button: ink outline, face, light top edge, dark bottom edge */
export function drawKey(g: DrawContext, x: number, y: number, w: number, h: number, lit: boolean, px = 1): void {
  const f = filler(g, px);
  f(x + 1, y, w - 2, 1, PAL.ink);
  f(x + 1, y + h - 1, w - 2, 1, PAL.ink);
  f(x, y + 1, 1, h - 2, PAL.ink);
  f(x + w - 1, y + 1, 1, h - 2, PAL.ink);
  f(x + 1, y + 1, w - 2, h - 2, lit ? PAL.pink : PAL.panelHi);
  f(x + 1, y + 1, w - 2, 1, lit ? PAL.pinkHi : '#45307a');
  f(x + 1, y + h - 2, w - 2, 1, lit ? PAL.pinkLo : PAL.panelLo);
}

/** A filled pixel circle (or ring when `inner` > 0), centred on (cx, cy), radius r */
export function drawDisc(g: DrawContext, cx: number, cy: number, r: number, colour: string, px = 1, inner = 0): void {
  const f = filler(g, px);
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
    if (inner > 0 && Math.abs(dy) < inner) {
      const ih = Math.floor(Math.sqrt(inner * inner - dy * dy + inner * 0.8));
      f(cx - half, cy + dy, half - ih, 1, colour);
      f(cx + ih + 1, cy + dy, half - ih, 1, colour);
    } else f(cx - half, cy + dy, half * 2 + 1, 1, colour);
  }
}

/** A filled pixel ellipse centred on (cx, cy) */
export function drawEllipse(g: DrawContext, cx: number, cy: number, rx: number, ry: number, colour: string, px = 1): void {
  const f = filler(g, px);
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.5))));
    f(cx - half, cy + dy, half * 2 + 1, 1, colour);
  }
}

/** Cuts text (with …) so it fits `maxW` screen units in the arcade font at `scale` */
export function fitArcadeText(text: string, maxW: number, scale = 1): string {
  const upper = text.toUpperCase();
  if (measureArcadeText(upper, scale) <= maxW) return upper;
  let t = upper;
  while (t.length > 1 && measureArcadeText(`${t}…`, scale) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/**
 * Arcade text on an art-pixel canvas: `size` 1 is the HUD font with one art pixel per font
 * pixel, 2 is double size. Coordinates in art pixels.
 */
export function pixelText(
  g: DrawContext,
  text: string,
  x: number,
  y: number,
  palette: HudPalette,
  size: 1 | 2 = 1,
  align: 'left' | 'center' | 'right' = 'left',
): number {
  return drawArcadeText(g, text, Math.round(x), Math.round(y), palette, size * 0.5, align);
}

/** A compact 3x5 pixel font (M, N and W wider) for small print such as map labels */
const TINY: Record<string, readonly string[]> = {
  A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'],
  B: ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'],
  C: ['.XX', 'X..', 'X..', 'X..', '.XX'],
  D: ['XX.', 'X.X', 'X.X', 'X.X', 'XX.'],
  E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'],
  F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
  G: ['.XX', 'X..', 'X.X', 'X.X', '.XX'],
  H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'],
  I: ['XXX', '.X.', '.X.', '.X.', 'XXX'],
  J: ['..X', '..X', '..X', 'X.X', '.X.'],
  K: ['X.X', 'X.X', 'XX.', 'X.X', 'X.X'],
  L: ['X..', 'X..', 'X..', 'X..', 'XXX'],
  M: ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'],
  N: ['X..X', 'XX.X', 'X.XX', 'X..X', 'X..X'],
  O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  P: ['XX.', 'X.X', 'XX.', 'X..', 'X..'],
  Q: ['.X.', 'X.X', 'X.X', 'XX.', '.XX'],
  R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
  S: ['.XX', 'X..', '.X.', '..X', 'XX.'],
  T: ['XXX', '.X.', '.X.', '.X.', '.X.'],
  U: ['X.X', 'X.X', 'X.X', 'X.X', 'XXX'],
  V: ['X.X', 'X.X', 'X.X', 'X.X', '.X.'],
  W: ['X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'],
  X: ['X.X', 'X.X', '.X.', 'X.X', 'X.X'],
  Y: ['X.X', 'X.X', '.X.', '.X.', '.X.'],
  Z: ['XXX', '..X', '.X.', 'X..', 'XXX'],
  '0': ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  '1': ['.X.', 'XX.', '.X.', '.X.', 'XXX'],
  '2': ['XX.', '..X', '.X.', 'X..', 'XXX'],
  '3': ['XX.', '..X', '.X.', '..X', 'XX.'],
  '4': ['X.X', 'X.X', 'XXX', '..X', '..X'],
  '5': ['XXX', 'X..', 'XX.', '..X', 'XX.'],
  '6': ['.XX', 'X..', 'XXX', 'X.X', 'XXX'],
  '7': ['XXX', '..X', '.X.', '.X.', '.X.'],
  '8': ['XXX', 'X.X', 'XXX', 'X.X', 'XXX'],
  '9': ['XXX', 'X.X', 'XXX', '..X', 'XX.'],
  '.': ['.', '.', '.', '.', 'X'],
  ':': ['.', 'X', '.', 'X', '.'],
  '-': ['...', '...', 'XXX', '...', '...'],
  '/': ['..X', '..X', '.X.', 'X..', 'X..'],
  "'": ['X', 'X', '.', '.', '.'],
  ' ': ['..', '..', '..', '..', '..'],
};

const TINY_COLOURS: Partial<Record<HudPalette, string>> = {
  white: PAL.white,
  dim: PAL.grey,
  green: PAL.green,
  red: PAL.red,
  gold: PAL.gold,
  cyan: PAL.cyan,
  pink: PAL.pinkHi,
  purple: '#c270ff',
  orange: PAL.orange,
};

/** Width of `tinyText` in font pixels (multiply by its `px`) */
export function tinyTextWidth(text: string): number {
  let w = 0;
  for (const ch of text.toUpperCase()) w += (TINY[ch]?.[0].length ?? 2) + 1;
  return Math.max(0, w - 1);
}

/**
 * Small print in the 3x5 font with a black outline, each font pixel `px` units square
 * (2 = one art pixel on the game screen). For labels such as those on the course map.
 */
export function tinyText(
  g: DrawContext,
  text: string,
  x: number,
  y: number,
  palette: HudPalette,
  align: 'left' | 'center' | 'right' = 'left',
  px = 2,
): void {
  const upper = text.toUpperCase();
  const w = tinyTextWidth(upper) * px;
  const snap = (v: number): number => Math.round(v / px) * px;
  const pen = snap(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  const top = snap(y);
  const colour = TINY_COLOURS[palette] ?? PAL.white;
  for (const pass of [0, 1]) {
    let p = pen;
    g.fillStyle = pass === 0 ? PAL.ink : colour;
    for (const ch of upper) {
      const glyph = TINY[ch] ?? TINY[' '];
      for (let gy = 0; gy < glyph.length; gy++) {
        for (let gx = 0; gx < glyph[gy].length; gx++) {
          if (glyph[gy][gx] !== 'X') continue;
          const fx = p + gx * px;
          const fy = top + gy * px;
          if (pass === 0) g.fillRect(fx - px, fy - px, px * 3, px * 3);
          else g.fillRect(fx, fy, px, px);
        }
      }
      p += (glyph[0].length + 1) * px;
    }
  }
}

/** Width in art pixels of `pixelText` */
export function pixelTextWidth(text: string, size: 1 | 2 = 1): number {
  return measureArcadeText(text, size * 0.5);
}

// --- The BEAT RACER logo ----------------------------------------------------------------

let logoCanvas: HTMLCanvasElement | null = null;

/**
 * BEAT RACER in big italic chrome letters: the arcade font blown up 4x, sheared, with a
 * sky-to-sunset chrome fill split by a white horizon line, a black outline and a deep
 * pink-purple 3D extrusion. Art-pixel canvas, drawn once.
 */
export function logoArt(): HTMLCanvasElement {
  if (logoCanvas) return logoCanvas;
  const text = 'BEAT RACER';
  const cell = 4;
  const gh = 9 * cell;
  const shear = 0.28;
  const extrude = 5;
  const pad = 3;
  let gw = 0;
  for (const ch of text) gw += ((GLYPHS[ch]?.[0].length ?? 3) + 1) * cell;
  const W = gw + Math.ceil(gh * shear) + extrude + pad * 2;
  const H = gh + extrude + pad * 2;
  const mask = new Uint8Array(W * H);
  let pen = pad;
  for (const ch of text) {
    const glyph = GLYPHS[ch];
    if (!glyph) continue;
    for (let gy = 0; gy < 9; gy++) {
      for (let gx = 0; gx < glyph[gy].length; gx++) {
        if (glyph[gy][gx] !== 'X') continue;
        for (let sy = 0; sy < cell; sy++) {
          const y = gy * cell + sy;
          const skew = Math.round((gh - y) * shear);
          for (let sx = 0; sx < cell; sx++) {
            const x = pen + gx * cell + sx + skew;
            mask[(pad + y) * W + x] = 1;
          }
        }
      }
    }
    pen += (glyph[0].length + 1) * cell;
  }
  const canvas = makeCanvas(W, H);
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(W, H);
  const put = (x: number, y: number, rgb: readonly number[]): void => {
    const i = (y * W + x) * 4;
    img.data[i] = rgb[0];
    img.data[i + 1] = rgb[1];
    img.data[i + 2] = rgb[2];
    img.data[i + 3] = 255;
  };
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
  // Extrusion first (down-right), dark at the back
  const extrudeCols = [[42, 8, 58], [74, 14, 92], [110, 20, 120], [150, 26, 128], [190, 34, 130]];
  for (let k = extrude; k >= 1; k--) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) if (at(x - k, y - k)) put(x, y, extrudeCols[extrude - k]);
    }
  }
  // Outline: any pixel next to the letters (or the extrusion's back) is black
  const filled = new Uint8Array(img.data.length / 4);
  for (let i = 0; i < filled.length; i++) filled[i] = img.data[i * 4 + 3] > 0 || mask[i] ? 1 : 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (filled[y * W + x]) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && filled[ny * W + nx]) near = true;
        }
      }
      if (near) put(x, y, [11, 4, 24]);
    }
  }
  // Chrome face: pale sky to deep blue, a white horizon, then gold to orange to pink
  const top = [[232, 252, 255], [168, 238, 255], [96, 206, 255], [52, 150, 232], [34, 96, 200]];
  const bottom = [[255, 236, 120], [255, 196, 64], [255, 140, 52], [255, 84, 92], [230, 40, 128]];
  for (let y = 0; y < H; y++) {
    const t = (y - pad) / (gh - 1);
    for (let x = 0; x < W; x++) {
      if (!at(x, y)) continue;
      let col: number[];
      if (t < 0.5) col = top[Math.min(4, Math.floor((t / 0.5) * 5))];
      else if (t < 0.56) col = [255, 255, 255];
      else col = bottom[Math.min(4, Math.floor(((t - 0.56) / 0.44) * 5))];
      // Light top-left edge of each stroke
      if (!at(x, y - 1) || !at(x - 1, y)) col = t < 0.5 ? [255, 255, 255] : [255, 246, 200];
      put(x, y, col);
    }
  }
  g.putImageData(img, 0, 0);
  logoCanvas = canvas;
  return canvas;
}
