import { SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import type { GameState } from '../types';
import { type Rect, barButtons, drawMenuBar, drawMenuHeader } from './menuParts';
import { boxPoints, drawArrow, drawGlass } from './menuScene';
import { neonFit, neonText } from './neonType';

/** What CONNECT shows: a line saying what's wrong or happening, and whether connecting can work at all */
export const connectView = { note: '', canConnect: true };

const CARD = { w: 330, h: 170, y: 186, gap: 36 };
const NOTE = { w: 700, h: 30, y: 400 };

/** Where everything you can press is, for the screen's width now */
export function connectLayout(): { connect: Rect; skip: Rect; go: Rect; back: Rect } {
  const mid = SCREEN_WIDTH / 2;
  const { w, h, y, gap } = CARD;
  return { connect: { x: mid - w - gap / 2, y, w, h }, skip: { x: mid + gap / 2, y, w, h }, go: barButtons().go, back: barButtons().back };
}

/** CONNECT: race to your own songs from Spotify, or to the game's own music */
export function renderConnect(ctx: GpuContext, state: GameState): void {
  const t = state.time;
  const mid = SCREEN_WIDTH / 2;
  const { canConnect, note } = connectView;
  const at = connectLayout();
  ctx.fillStyle = 'rgba(18, 8, 48, 0.3)';
  ctx.fillRect(0, 0, SCREEN_WIDTH, 540);
  drawMenuHeader(ctx, t, 'YOUR MUSIC', 'WHAT WILL YOU RACE TO?', '2 WAYS', 'BEAT FM', 330);

  const cards = [
    { r: at.connect, name: 'SPOTIFY', about: ['PICK ANY OF YOUR SONGS:', 'THE ROAD IS BUILT TO FIT IT'], does: 'CONNECT SPOTIFY', line: ['#7dffb0', '#1ed760'], fill: 'rgba(12, 62, 48, 0.86)', on: canConnect },
    { r: at.skip, name: 'IN-GAME MUSIC', about: ['THE BEAT RACER SOUNDTRACK:', 'NOTHING TO SET UP'], does: 'PLAY NOW', line: ['#4fe3f2', '#ef5fe0'], fill: 'rgba(17, 12, 48, 0.86)', on: true },
  ] as const;
  cards.forEach(({ r, name, about, does, line, fill, on }, i) => {
    ctx.globalAlpha = on ? 1 : 0.45;
    drawGlass(ctx, `connect${i}`, r.x, r.y, r.w, r.h, [18, 0, r.w, 0, r.w, r.h - 18, r.w - 18, r.h, 0, r.h, 0, 18], { line, fill, round: 5, thick: 2.5, glow: 12, inner: 'rgba(160, 220, 255, 0.25)' });
    const cx = r.x + r.w / 2;
    neonText(ctx, name, cx, r.y + 24, 25, i ? 'ice' : 'white', 'label', 'center');
    about.forEach((words, k) => neonText(ctx, words, cx, r.y + 67 + k * 18, 10.5, 'white', 'plain', 'center'));
    const w = 232;
    const first = i === (canConnect ? 0 : 1);
    const y = r.y + r.h - 52;
    drawGlass(ctx, `connectKey${first}`, cx - w / 2, y, w, 32, boxPoints(w, 32), { line: first ? ['#ffe27a', '#ffb02e'] : ['#5fc4dd', '#5fc4dd'], fill: first ? 'rgba(168, 100, 22, 0.7)' : 'rgba(30, 60, 110, 0.7)', thick: 1.5, round: 5, glow: 6 });
    neonText(ctx, does, cx, y + 9, 14, first ? 'gold' : 'ice', 'label', 'center');
    if (first) drawArrow(ctx, cx - w / 2 - 6 + Math.max(0, Math.sin(t * 6)) * 3, y + 16, 12, 1);
    ctx.globalAlpha = 1;
  });

  if (note) {
    drawGlass(ctx, 'connectNote', mid - NOTE.w / 2, NOTE.y, NOTE.w, NOTE.h, [10, 0, NOTE.w, 0, NOTE.w - 10, NOTE.h, 0, NOTE.h], { line: ['#ffd14a', '#ffd14a'], fill: 'rgba(17, 12, 48, 0.9)', thick: 1.5, round: 3, glow: 6 });
    const fit = neonFit(note, 12, 9, NOTE.w - 40);
    neonText(ctx, fit.text, mid, NOTE.y + 9, fit.size, 'gold', 'plain', 'center');
  }
  drawMenuBar(ctx, state.touchControls, { tip: 'YOU CAN CHANGE THIS IN OPTIONS', go: 'CONNECT', back: 'IN-GAME' });
}
