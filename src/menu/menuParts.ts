import { HUD_SAFE_LEFT, HUD_SAFE_RIGHT, SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import { bake } from './bake';
import { boxPoints, drawArrow, drawGlass, drawGlint } from './menuScene';
import { neonFit, neonText, neonWidth } from './neonType';

/** What the select screens share: title, corner tags, side panels and the bar of keys */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The side panels' top and height */
export const PANEL = { y: 168, h: 206 };
const BAR = { y: 509, w: 620 };
const CYAN = ['#4fd8ee', '#4fd8ee'] as const;

/** Where words start on the left and end on the right: the panels reach the screen's edges, their words clear of a phone's camera */
export const menuMargins = (): { left: number; right: number } => ({
  left: Math.max(28, HUD_SAFE_LEFT + 12),
  right: SCREEN_WIDTH - Math.max(24, HUD_SAFE_RIGHT + 12),
});

/** The bar's two buttons */
export const barButtons = (): { go: Rect; back: Rect } => ({
  go: { x: SCREEN_WIDTH / 2 + 14, y: BAR.y - 9, w: 136, h: 38 },
  back: { x: SCREEN_WIDTH / 2 + 160, y: BAR.y - 9, w: 122, h: 38 },
});

/** The chrome title with its plaque (`wide` across), and a tag in each top corner */
export function drawMenuHeader(ctx: GpuContext, time: number, title: string, plaque: string, count: string, tag = 'FREE PLAY', wide = 296): void {
  const cx = SCREEN_WIDTH / 2;
  const { left, right } = menuMargins();
  neonText(ctx, title, cx, 30, 58, 'chrome', 'title', 'center');
  const half = neonWidth(title, 58, 'title') / 2;
  drawGlint(ctx, cx - half + 4, 37, 60, Math.max(0, Math.sin(time * 1.25)) ** 3);
  drawGlint(ctx, cx + half + 8, 37, 60, Math.max(0, Math.sin(time * 1.25 + 2)) ** 3);
  drawGlass(ctx, 'plaque', cx - wide / 2, 108, wide, 29, [0, 0, wide, 0, wide - 16, 29, 16, 29], { line: CYAN, thick: 1.5, round: 2, glow: 5 });
  neonText(ctx, plaque, cx, 115, 15, 'ice', 'label', 'center');

  const tagL = left + 138;
  drawGlass(ctx, 'tagL', -20, 20, tagL + 20, 32, [0, 0, tagL + 20, 0, tagL + 6, 32, 0, 32], { line: CYAN, thick: 1.5, round: 2, glow: 5 });
  neonText(ctx, tag, left, 28, 16, 'gold', 'label');
  const tagR = SCREEN_WIDTH - right + 92;
  drawGlass(ctx, 'tagR', SCREEN_WIDTH - tagR, 20, tagR + 20, 32, [0, 0, tagR + 20, 0, tagR + 20, 32, 14, 32], { line: CYAN, thick: 1.5, round: 2, glow: 5 });
  const fit = neonFit(count, 16, 11, 84, 'label');
  neonText(ctx, fit.text, right, 28 + (16 - fit.size) / 2, fit.size, 'gold', 'label', 'right');
}

/** The panel on the left, `width` from where its words start */
export function drawLeftPanel(ctx: GpuContext, width: number): void {
  const w = menuMargins().left + width;
  drawGlass(ctx, 'panelL', -20, PANEL.y, w + 20, PANEL.h, [0, 0, w + 20, 0, w - 20, PANEL.h, 0, PANEL.h], { line: ['#7fe9d0', '#ffcb4d'], round: 10, inner: 'rgba(110, 220, 255, 0.45)' });
}

/** The panel on the right; its words start at `inner` */
export function drawRightPanel(ctx: GpuContext, inner: number): void {
  const x = inner - 36;
  const w = SCREEN_WIDTH - x + 20;
  drawGlass(ctx, 'panelR', x, PANEL.y, w, PANEL.h, [0, 0, w, 0, w, PANEL.h, 22, PANEL.h], { line: ['#9fb4ff', '#f264e6'], round: 10, inner: 'rgba(110, 220, 255, 0.45)' });
}

/** A labelled line in a panel, made smaller if it would be wider than `room` */
export function fact(ctx: GpuContext, x: number, y: number, label: string, value: string, room = Infinity, ink: 'white' | 'gold' = 'white'): void {
  let size = 11;
  while (size > 8 && neonWidth(`${label}:`, size) + neonWidth(value, size) + 7 > room) size -= 0.5;
  const down = (11 - size) / 2;
  const w = neonText(ctx, `${label}:`, x, y + down, size, 'cyan');
  neonText(ctx, value, x + w + 7, y + down, size, ink);
}

/** A key's name in a little frame, then what it does */
function drawHint(ctx: GpuContext, x: number, y: number, key: string, does: string, ink: 'white' | 'gold' = 'white'): void {
  const w = neonWidth(key, 8) + 10;
  drawGlass(ctx, `key${key}`, x, y - 3, w, 16, boxPoints(w, 16), { line: ['#8fe9ff', '#8fe9ff'], fill: 'rgba(40, 60, 120, 0.7)', thick: 1, round: 3, glow: 2 });
  neonText(ctx, key, x + w / 2, y + 1, 8, 'white', 'plain', 'center');
  neonText(ctx, does, x + w + 7, y, 10, ink);
}

/** The bar along the bottom: what the keys do (or the tip, if there's nothing to change), or on a touch screen a tip and two proper buttons */
export function drawMenuBar(ctx: GpuContext, touch: boolean, words: { arrows?: string; upDown?: string; tip: string; go: string; back?: string }): void {
  const cx = SCREEN_WIDTH / 2;
  const x = cx - BAR.w / 2;
  const { go, back } = barButtons();
  drawGlass(ctx, touch ? 'barT' : 'bar', x, touch ? BAR.y - 15 : BAR.y, BAR.w, 60, [18, 0, BAR.w - 18, 0, BAR.w, 60, 0, 60], { line: CYAN, thick: 1.5, round: 3, glow: 5 });
  if (touch) {
    neonText(ctx, words.tip, x + 34, BAR.y + 5, 10, 'white');
    for (const [r, word, ink, line] of [[go, words.go, 'gold', '#ffd14a'], [back, words.back ?? 'BACK', 'ice', '#5fc4dd']] as const) {
      drawGlass(ctx, `press${ink}`, r.x, r.y + 3, r.w, r.h - 6, boxPoints(r.w, r.h - 6), { line: [line, line], fill: ink === 'gold' ? 'rgba(168, 100, 22, 0.62)' : 'rgba(30, 60, 110, 0.7)', thick: 1.5, round: 5, glow: 5 });
      neonText(ctx, word, r.x + r.w / 2, r.y + r.h / 2 - 7, 14, ink, 'label', 'center');
    }
    return;
  }
  const y = BAR.y + 12;
  if (words.arrows) {
    drawArrow(ctx, cx - 276, y + 5, 8, -1);
    drawArrow(ctx, cx - 258, y + 5, 8, 1);
    neonText(ctx, words.arrows, cx - 250, y, 10, 'white');
  } else neonText(ctx, words.tip, x + 34, y, 10, 'white');
  if (words.upDown) drawHint(ctx, cx - 192, y, 'UP/DOWN', words.upDown);
  drawHint(ctx, go.x + 12, y, 'ENTER', words.go, 'gold');
  drawHint(ctx, back.x + 6, y, 'ESC', words.back ?? 'BACK');
}

/** Arrowheads either side of the chosen card, nudging outwards */
export function drawCardArrows(ctx: GpuContext, r: Rect, time: number, gap: number): void {
  const nudge = Math.max(0, Math.sin(time * 6)) * 3;
  drawArrow(ctx, r.x - gap - nudge, r.y + r.h / 2, 11, -1);
  drawArrow(ctx, r.x + r.w + gap + nudge, r.y + r.h / 2, 11, 1);
}

/** A row of five stars, `lit` of them gold */
export function drawStars(ctx: GpuContext, x: number, y: number, size: number, lit: number): void {
  for (let i = 0; i < 5; i++) {
    const on = i < lit;
    const star = bake(`star${on}${size}`, size + 4, size + 4, (g) => {
      const m = size / 2 + 2;
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = (size / 2) * (k % 2 ? 0.45 : 1);
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
      }
      g.closePath();
      g.lineJoin = 'round';
      g.fillStyle = on ? '#ffcf4a' : 'rgba(20, 16, 50, 0.6)';
      g.fill();
      g.strokeStyle = on ? '#fff0a8' : 'rgba(190, 200, 240, 0.75)';
      g.lineWidth = 0.8;
      g.stroke();
    });
    ctx.drawImage(star, x + i * (size + 3) - 2, y - 2, size + 4, size + 4);
  }
}
