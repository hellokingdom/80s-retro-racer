import type { DrawContext } from '../engine/pixiContext';
import { makeCanvas } from '../pixelUi';

/**
 * The menus' lettering: chunky, chamfered 80s arcade capitals drawn from strokes, so any
 * words can be set at any size. Each piece of text is drawn once (chrome, gold, ice...) at
 * twice game size and kept.
 */

/** Each letter as lines through the middle of its strokes, on a grid 4 wide (or as given) and 6 tall */
const LETTERS: Record<string, { w?: number; d: string }> = {
  A: { d: '0,6 0,1 1,0 3,0 4,1 4,6|0,3.6 4,3.6' },
  B: { d: '0,0 3,0 4,1 4,2.1 3.1,3 4,3.9 4,5 3,6 0,6 0,0|0,3 3.1,3' },
  C: { d: '4,1.5 4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,4.5' },
  D: { d: '0,0 3,0 4,1 4,5 3,6 0,6 0,0 3,0' },
  E: { d: '4,0 0,0 0,6 4,6|0,3 3.2,3' },
  F: { d: '4,0 0,0 0,6|0,3 3.2,3' },
  G: { d: '4,1.3 4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.2 2.4,3.2' },
  H: { d: '0,0 0,6|4,0 4,6|0,3 4,3' },
  I: { w: 0, d: '0,0 0,6' },
  J: { w: 3.6, d: '3.6,0 3.6,5 2.6,6 1,6 0,5 0,4.4' },
  K: { d: '0,0 0,6|4,0 1,3 0,3|1,3 4,6' },
  L: { w: 3.5, d: '0,0 0,6 3.5,6' },
  M: { w: 5, d: '0,6 0,0 2.5,3 5,0 5,6' },
  N: { d: '0,6 0,0 4,6 4,0' },
  O: { d: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0 3,0' },
  P: { d: '0,6 0,0 3,0 4,1 4,2.6 3,3.6 0,3.6' },
  Q: { d: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0 3,0|2.5,4.5 4.2,6.2' },
  R: { d: '0,6 0,0 3,0 4,1 4,2.5 3,3.5 0,3.5|2.4,3.5 4,6' },
  S: { d: '4,1.3 4,1 3,0 1,0 0,1 0,2 1,3 3,3 4,4 4,5 3,6 1,6 0,5 0,4.7' },
  T: { d: '0,0 4,0|2,0 2,6' },
  U: { d: '0,0 0,5 1,6 3,6 4,5 4,0' },
  V: { d: '0,0 0,3.6 2,6 4,3.6 4,0' },
  W: { w: 5, d: '0,0 0,6 2.5,3 5,6 5,0' },
  X: { d: '0,0 4,6|4,0 0,6' },
  Y: { d: '0,0 0,1.4 2,3.2 4,1.4 4,0|2,3.2 2,6' },
  Z: { d: '0,0 4,0 0,6 4,6' },
  0: { d: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0 3,0' },
  1: { w: 1.4, d: '0,0.9 1.4,0 1.4,6' },
  2: { d: '0,1.3 0,1 1,0 3,0 4,1 4,2.2 0,5.2 0,6 4,6' },
  3: { d: '0,0.9 1,0 3,0 4,1 4,2.1 3.1,3 4,3.9 4,5 3,6 1,6 0,5.1|1.4,3 3.1,3' },
  4: { d: '3.2,6 3.2,0 0,4.2 4,4.2' },
  5: { d: '4,0 0,0 0,2.5 3,2.5 4,3.5 4,5 3,6 1,6 0,5.1' },
  6: { d: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.6 3,2.7 0,2.7' },
  7: { d: '0,0 4,0 4,0.8 1.6,6' },
  8: { d: '1,0 3,0 4,1 4,2.1 3.1,3 4,3.9 4,5 3,6 1,6 0,5 0,3.9 0.9,3 0,2.1 0,1 1,0 3,0|0.9,3 3.1,3' },
  9: { d: '0,5 1,6 3,6 4,5 4,1 3,0 1,0 0,1 0,2.4 1,3.3 4,3.3' },
  '.': { w: 0, d: '0,6 0,5.95' },
  ',': { w: 0.4, d: '0.4,5.7 0,6.8' },
  ':': { w: 0, d: '0,1.9 0,1.85|0,5.2 0,5.15' },
  '-': { w: 2.2, d: '0,3.1 2.2,3.1' },
  '/': { w: 2.4, d: '0,6.4 2.4,-0.4' },
  "'": { w: 0, d: '0,-0.2 0,1.1' },
  '!': { w: 0, d: '0,0 0,3.9|0,6 0,5.95' },
  '+': { w: 3, d: '0,3 3,3|1.5,1.5 1.5,4.5' },
  '%': { w: 7, d: '1.8,6 5.2,0|0,0.1 0,1.3|7,4.7 7,5.9' },
  '©': { w: 5, d: '1.2,0 3.8,0 5,1.2 5,4.8 3.8,6 1.2,6 0,4.8 0,1.2 1.2,0 3.8,0|3.4,2.3 2.9,1.9 2.1,1.9 1.6,2.4 1.6,3.6 2.1,4.1 2.9,4.1 3.4,3.7' },
  '·': { w: 0, d: '0,3.1 0,3.05' },
  '&': { w: 4.4, d: '4.4,6 0.8,2 0.8,0.9 1.6,0 2.5,0 3.2,0.8 3.2,1.6 0,4 0,5.1 1,6 2.6,6 4.4,3.6' },
  '(': { w: 1.3, d: '1.3,-0.4 0,1.2 0,4.8 1.3,6.4' },
  ')': { w: 1.3, d: '0,-0.4 1.3,1.2 1.3,4.8 0,6.4' },
  '?': { w: 3.6, d: '0,1 1,0 2.6,0 3.6,1 3.6,2 1.8,3.2 1.8,3.9|1.8,6 1.8,5.95' },
  '"': { w: 1.5, d: '0,-0.2 0,1.1|1.5,-0.2 1.5,1.1' },
  '#': { d: '1.2,0.4 0.8,5.6|3.2,0.4 2.8,5.6|0,2 4,2|0,4 4,4' },
  '*': { w: 2.4, d: '1.2,0 1.2,2.6|0,0.6 2.4,2|2.4,0.6 0,2' },
  '=': { w: 2.6, d: '0,2.1 2.6,2.1|0,4.1 2.6,4.1' },
  _: { d: '0,6.4 4,6.4' },
  '$': { d: '4,1.6 4,1.3 3,0.5 1,0.5 0,1.3 0,2.2 1,3 3,3 4,3.8 4,4.7 3,5.5 1,5.5 0,4.7 0,4.4|2,-0.4 2,6.4' },
  '…': { w: 3.6, d: '0,6 0,5.95|1.8,6 1.8,5.95|3.6,6 3.6,5.95' },
};

/** Marks written with one of the letters above instead */
const ALIKE: Record<string, string> = { '’': "'", '‘': "'", '`': "'", '´': "'", '“': '"', '”': '"', '–': '-', '—': '-', '~': '-', '[': '(', ']': ')', '{': '(', '}': ')', '|': '/', ';': ',', '•': '·', '×': 'X', Ø: 'O', Æ: 'AE', Œ: 'OE', Ł: 'L', Đ: 'D' };
/** For words in other alphabets (song titles can be anything) */
const OTHER_FONT = "900 100px 'Arial Black', 'Hiragino Sans', 'Noto Sans', system-ui, sans-serif";

/** Capitals with accents dropped; `drawn` is false if some of it has no letter here, so needs the other font */
function spell(text: string): { text: string; drawn: boolean } {
  const caps = text.toUpperCase();
  if (/^[ -Z_©·]*$/.test(caps) && !/[;<>@]/.test(caps)) return { text: caps, drawn: true };
  const plain = Array.from(caps.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), (ch) => ALIKE[ch] ?? ch).join('');
  const drawn = Array.from(plain).every((ch) => ch === ' ' || LETTERS[ch]);
  return { text: drawn ? plain : caps, drawn };
}

let measuring: CanvasRenderingContext2D | null = null;
/** Width of words in the other font, as a share of their capitals' height */
function otherWidth(text: string): number {
  if (!measuring) {
    measuring = makeCanvas(1, 1).getContext('2d')!;
    measuring.font = OTHER_FONT;
  }
  return measuring.measureText(text).width / 100 / CAP_HEIGHT;
}
/** The other font's capitals, as a share of its size */
const CAP_HEIGHT = 0.72;

export type NeonInk = 'chrome' | 'gold' | 'ice' | 'white' | 'cyan' | 'pink' | 'dim';

interface Ink {
  /** Colours from top to bottom */
  fill: ReadonlyArray<readonly [number, string]>;
  rim: string;
  edge: string;
  /** The sides of the raised letters */
  side: readonly [string, string];
}

const INKS: Record<NeonInk, Ink> = {
  chrome: {
    fill: [[0, '#3f9fdc'], [0.24, '#6fdcf2'], [0.46, '#f4ffff'], [0.49, '#5b1d84'], [0.66, '#d92f9c'], [0.84, '#ff8a66'], [1, '#ffe07a']],
    rim: '#dcecff', edge: '#170a35', side: ['#8a4fb0', '#3a1a66'],
  },
  gold: {
    fill: [[0, '#fff6a8'], [0.45, '#ffd23e'], [0.55, '#ffb31f'], [1, '#f58a12']],
    rim: '#fff3b0', edge: '#4a1704', side: ['#a8480a', '#5a1f06'],
  },
  ice: {
    fill: [[0, '#eaffff'], [0.42, '#9becfb'], [0.55, '#5cc6ec'], [1, '#3a8fd6']],
    rim: '#d8fbff', edge: '#0d1240', side: ['#2a4f9c', '#172a66'],
  },
  white: { fill: [[0, '#ffffff'], [1, '#dfe6f7']], rim: '#ffffff', edge: '#120a2e', side: ['#3b2d66', '#1d1440'] },
  cyan: { fill: [[0, '#a6f4ff'], [1, '#4cc4ea']], rim: '#a6f4ff', edge: '#0c0a2c', side: ['#1f3f80', '#12245a'] },
  pink: { fill: [[0, '#ffb3dc'], [0.5, '#ff5fb4'], [1, '#e02c96']], rim: '#ffd0ea', edge: '#2a0632', side: ['#7a1766', '#43103f'] },
  dim: { fill: [[0, '#8f8ab8'], [1, '#6f6a9c']], rim: '#8f8ab8', edge: '#120a2e', side: ['#2c2350', '#1a1438'] },
};

/** What to draw: a title with raised sides, a label with a rim, or small plain words */
export type NeonStyle = 'title' | 'label' | 'plain';

/** Stroke thickness and the space between letters (in grid units) */
const WEIGHT: Record<NeonStyle, { stroke: number; gap: number; slant: number; raise: number }> = {
  title: { stroke: 1.5, gap: 2.35, slant: 0.2, raise: 1 },
  label: { stroke: 1.3, gap: 2.2, slant: 0.14, raise: 0.42 },
  plain: { stroke: 0.84, gap: 1.75, slant: 0, raise: 0 },
};
const SPACE = 3.1;
/** Pixels drawn per game unit */
const SHARP = 2;

interface Piece {
  canvas: HTMLCanvasElement;
  /** Width of the words themselves, and where they start in the picture (game units) */
  width: number;
  left: number;
  top: number;
}

const pieces = new Map<string, Piece>();
/** Most pieces kept (browsing songs goes through a lot of titles) */
const KEEP = 400;
const parsed = new Map<string, Array<Array<[number, number]>>>();

function strokesOf(ch: string): Array<Array<[number, number]>> {
  let s = parsed.get(ch);
  if (!s) {
    s = LETTERS[ch].d.split('|').map((line) => line.split(' ').map((p) => p.split(',').map(Number) as [number, number]));
    parsed.set(ch, s);
  }
  return s;
}

/** Words' width in grid units */
function gridWidth(text: string, style: NeonStyle): number {
  const { gap } = WEIGHT[style];
  let x = 0;
  for (const ch of text) x += ch === ' ' ? SPACE : LETTERS[ch] ? (LETTERS[ch].w ?? 4) + gap : 0;
  return Math.max(0, x - gap) + WEIGHT[style].stroke;
}

/** How wide `text` comes out with capitals `size` tall (game units) */
export function neonWidth(text: string, size: number, style: NeonStyle = 'plain'): number {
  const word = spell(text);
  return word.drawn ? (gridWidth(word.text, style) * size) / (6 + WEIGHT[style].stroke) : otherWidth(word.text) * size;
}

const fitted = new Map<string, { text: string; size: number }>();
/** Makes words fit in `room`: smaller, down to `least`, then cut short */
export function neonFit(text: string, size: number, least: number, room: number, style: NeonStyle = 'plain'): { text: string; size: number } {
  const key = `${style}|${size}|${least}|${room}|${text}`;
  const known = fitted.get(key);
  if (known) return known;
  const lean = WEIGHT[style].slant;
  const wide = (words: string, tall: number): number => neonWidth(words, tall, style) + lean * tall;
  let tall = size;
  while (tall > least && wide(text, tall) > room) tall = Math.max(least, tall - 0.5);
  const letters = Array.from(text.trim());
  let words = letters.join('');
  while (letters.length > 1 && wide(words, tall) > room) {
    letters.pop();
    words = `${letters.join('').trimEnd()}…`;
  }
  const fit = { text: words, size: tall };
  if (fitted.size > 300) fitted.clear();
  fitted.set(key, fit);
  return fit;
}

function build(words: string, size: number, ink: Ink, style: NeonStyle): Piece {
  const { text, drawn } = spell(words);
  const { stroke, gap, slant, raise } = WEIGHT[style];
  const unit = (size / (6 + stroke)) * SHARP;
  const height = size * SHARP;
  const width = drawn ? gridWidth(text, style) * unit : otherWidth(text) * height;
  const rim = style === 'plain' ? 0 : Math.max(1.2, unit * 0.22);
  const edge = style === 'plain' ? Math.max(1.5, unit * 0.42) : Math.max(2, unit * 0.34);
  const deep = Math.round(raise * unit);
  const pad = Math.ceil(rim + edge + 3);
  const lean = slant * height;
  const canvas = makeCanvas(Math.ceil(width + lean + pad * 2 + deep), Math.ceil(height + pad * 2 + deep + unit * 0.5));
  const g = canvas.getContext('2d')!;
  g.lineJoin = 'miter';
  g.miterLimit = 2.2;
  g.lineCap = 'square';

  if (!drawn) {
    g.font = OTHER_FONT.replace('100px', `${height / CAP_HEIGHT}px`);
    g.lineJoin = 'round';
  }
  const path = new Path2D();
  let x = 0;
  const at = (px: number, py: number): [number, number] => [pad + (px + stroke / 2) * unit, pad + (py + stroke / 2) * unit];
  /** Leans everything drawn next over to the right, moved by `i` along the raised sides */
  const lay = (i: number): void => g.setTransform(1, 0, -slant, 1, slant * (height + pad) + i * 0.8, i);
  for (const ch of drawn ? text : '') {
    const letter = LETTERS[ch];
    if (!letter) {
      x += ch === ' ' ? SPACE : 0;
      continue;
    }
    for (const line of strokesOf(ch)) line.forEach(([px, py], i) => (i ? path.lineTo(...at(x + px, py)) : path.moveTo(...at(x + px, py))));
    x += (letter.w ?? 4) + gap;
  }
  const draw = (w: number, colour: string | CanvasGradient): void => {
    g.lineWidth = Math.max(w, 0.01);
    g.strokeStyle = colour;
    if (drawn) g.stroke(path);
    else {
      g.fillStyle = colour;
      g.strokeText(text, pad, pad + height);
      g.fillText(text, pad, pad + height);
    }
  };
  const body = drawn ? stroke * unit : 0;
  // Raised sides, going down and to the right
  for (let i = deep; i > 0; i--) {
    lay(i);
    draw(body + (rim + edge) * 2, ink.edge);
  }
  lay(0);
  draw(body + (rim + edge) * 2, ink.edge);
  for (let i = deep; i > 0; i--) {
    lay(i);
    draw(body + rim * 2, i > deep * 0.45 ? ink.side[1] : ink.side[0]);
  }
  lay(0);
  if (rim) {
    draw(body + rim * 2 + 1.2, ink.edge);
    const shine = g.createLinearGradient(0, pad, 0, pad + height);
    shine.addColorStop(0, '#ffffff');
    shine.addColorStop(0.5, ink.rim);
    shine.addColorStop(1, ink.side[0]);
    draw(body + rim * 2, shine);
  }
  const fill = g.createLinearGradient(0, pad, 0, pad + height);
  for (const [stop, colour] of ink.fill) fill.addColorStop(stop, colour);
  draw(rim ? Math.max(0, body - rim * 0.5) : body, fill);
  return { canvas, width: (width + lean) / SHARP, left: pad / SHARP, top: pad / SHARP };
}

/** Draws words with their capitals `size` tall, their top at `y`; returns their width (game units) */
export function neonText(
  ctx: DrawContext,
  text: string,
  x: number,
  y: number,
  size: number,
  ink: NeonInk,
  style: NeonStyle = 'plain',
  align: 'left' | 'center' | 'right' = 'left',
): number {
  const key = `${style}|${ink}|${size}|${text}`;
  let p = pieces.get(key);
  if (!p) {
    if (pieces.size >= KEEP) pieces.delete(pieces.keys().next().value!);
    pieces.set(key, (p = build(text, size, INKS[ink], style)));
  }
  const from = align === 'left' ? x : align === 'center' ? x - p.width / 2 : x - p.width;
  ctx.drawImage(p.canvas, snap(from - p.left), snap(y - p.top), p.canvas.width / SHARP, p.canvas.height / SHARP);
  return p.width;
}

const snap = (v: number): number => Math.round(v * SHARP) / SHARP;
