import { courseById } from '../engine/arcadeCourses';
import { SCREEN_WIDTH } from '../engine/constants';
import { courseKm } from '../engine/courseGen';
import type { GpuContext } from '../engine/pixiContext';
import type { GameState, SelectView } from '../types';
import { bake, glassPicture } from './bake';
import { PANEL, type Rect, barButtons, drawLeftPanel, drawMenuBar, drawMenuHeader, drawRightPanel, menuMargins } from './menuParts';
import { boxPoints, drawArrow, drawGlass, drawGlint } from './menuScene';
import { type NeonInk, type NeonStyle, neonFit, neonText } from './neonType';
import { drawPadButton } from './padButtons';

/** Covers are 38 pixels across: each is drawn at a whole number of times that, so its pixels stay even */
const COVER = { size: 228, y: 146 };
/** The covers' middles from the chosen one's, and their sizes: the chosen song, then its neighbours */
const SPOTS = [
  { x: 0, size: COVER.size, light: 1 },
  { x: 195, size: 114, light: 0.75 },
  { x: 308, size: 76, light: 0.5 },
  { x: 370, size: 38, light: 0 },
] as const;
const SIDE = 166;
const LISTS = { top: 50, pitch: 29, most: 5 };
const DIAL = { y: 449, w: 420, h: 26 };
/** How wide the dial is with a message on it */
const SAY_W = 620;

/** Which lists are on show: a few either side of the one chosen */
export function listsShown(view: SelectView): number[] {
  const count = Math.min(LISTS.most, view.sourceNames.length);
  const from = Math.max(0, Math.min(view.sourceIndex - 2, view.sourceNames.length - count));
  return Array.from({ length: count }, (_, i) => from + i);
}

/** Where everything you can press is, for the screen's width now */
export function musicSelectLayout(): { covers: Rect; lists: Rect[]; play: Rect; back: Rect; say: Rect } {
  const inner = menuMargins().right - SIDE;
  const reach = SPOTS[1].x + SPOTS[1].size / 2;
  return {
    covers: { x: SCREEN_WIDTH / 2 - reach, y: COVER.y, w: reach * 2, h: COVER.size },
    lists: Array.from({ length: LISTS.most }, (_, i) => ({ x: inner - 12, y: PANEL.y + LISTS.top + i * LISTS.pitch - 8, w: SIDE + 20, h: LISTS.pitch - 2 })),
    play: barButtons().go,
    back: barButtons().back,
    say: { x: SCREEN_WIDTH / 2 - SAY_W / 2, y: DIAL.y, w: SAY_W, h: DIAL.h },
  };
}

/** Half the width of the chosen cover: presses further out than this are on its neighbours */
export const COVER_HALF = COVER.size / 2;

/** How the covers and the dial's needle glide to what's chosen */
const glide = { list: -1, position: 0, by: 0, needle: 0.5, at: 0 };

function moveOn(view: SelectView, time: number): void {
  const dt = Math.min(0.1, Math.max(0, time - glide.at));
  glide.at = time;
  if (view.sourceIndex !== glide.list) glide.by = 0;
  else if (view.position !== glide.position && glide.position) {
    const step = view.position - glide.position;
    // (From the last song round to the first is still one to the right)
    glide.by = Math.abs(step) > view.total / 2 ? -Math.sign(step) : Math.sign(step);
  }
  glide.list = view.sourceIndex;
  glide.position = view.position;
  glide.by *= Math.exp(-dt * 13);
  if (Math.abs(glide.by) < 0.004) glide.by = 0;
  // Nothing loaded yet: the needle sweeps the dial, looking
  const target = view.loading && !view.total ? 0.5 + 0.45 * Math.sin(time * 2.4) : view.total > 1 ? (view.position - 1) / (view.total - 1) : 0.5;
  glide.needle += (target - glide.needle) * (1 - Math.exp(-dt * 9));
}

/** Words made to fit in `room` */
function fitted(ctx: GpuContext, text: string, x: number, y: number, size: number, least: number, room: number, ink: NeonInk, style: NeonStyle = 'plain', align: 'left' | 'center' = 'left'): void {
  const fit = neonFit(text, size, least, room, style);
  neonText(ctx, fit.text, x, y + (size - fit.size) / 2, fit.size, ink, style, align);
}

/** A cover still on its way, or that never came: a note on dark glass */
const blankCover = (): HTMLCanvasElement =>
  bake('blankCover', 76, 76, (g) => {
    const back = g.createLinearGradient(0, 0, 76, 76);
    back.addColorStop(0, '#2b1a68');
    back.addColorStop(1, '#6a1b6e');
    g.fillStyle = back;
    g.fillRect(0, 0, 76, 76);
    g.fillStyle = '#7ff0ff';
    g.beginPath();
    g.ellipse(28, 53, 8, 6, -0.3, 0, Math.PI * 2);
    g.ellipse(50, 48, 8, 6, -0.3, 0, Math.PI * 2);
    g.fill();
    g.fillRect(33, 24, 3, 29);
    g.fillRect(55, 19, 3, 29);
    g.beginPath();
    for (const [x, y] of [[33, 24], [58, 18], [58, 27], [33, 33]]) g.lineTo(x, y);
    g.fill();
  });

function drawCover(ctx: GpuContext, cover: HTMLCanvasElement | null, x: number, y: number, size: number, light: number, chosen: boolean): void {
  const box = COVER.size;
  const { panel, pad } = glassPicture(chosen ? 'coverOn' : 'cover', box, box, boxPoints(box, box), {
    line: chosen ? ['#ffe27a', '#ffa62e'] : ['#5fc4dd', '#5fc4dd'],
    fill: '#0c0826', round: 3, thick: chosen ? 4 : 5, glow: chosen ? 16 : 8,
  });
  const k = size / box;
  ctx.globalAlpha = Math.min(1, light * 1.4);
  ctx.drawImage(panel, x - size / 2 - pad * k, y - size / 2 - pad * k, (box + pad * 2) * k, (box + pad * 2) * k);
  ctx.globalAlpha = light;
  ctx.imageSmoothingEnabled = !cover;
  ctx.drawImage(cover ?? blankCover(), x - size / 2, y - size / 2, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 1;
}

const paceOf = (bpm: number): string => (bpm < 90 ? 'CRUISING' : bpm < 115 ? 'GROOVING' : bpm < 140 ? 'FAST' : 'FLAT OUT');

/**
 * MUSIC SELECT: the songs' covers in the middle, what the chosen one means for the race on the
 * left, your lists on the right, and a radio dial showing how far through the list you are.
 */
export function renderMusicSelect(ctx: GpuContext, view: SelectView, state: GameState): void {
  const t = state.time;
  const mid = SCREEN_WIDTH / 2;
  const { left, right } = menuMargins();
  const inner = right - SIDE;
  moveOn(view, t);
  const chosen = view.cards.find((c) => c.offset === 0);
  const count = view.total ? `${view.position}/${view.total}` : '-/-';
  drawMenuHeader(ctx, t, 'MUSIC SELECT', 'PICK A SONG TO RACE TO', count, 'BEAT FM', 330);

  // How long since the song's last beat (0..1), were it playing
  const beats = chosen?.bpm ? (t * chosen.bpm) / 60 : null;
  const pulse = beats === null ? 0 : (1 - (beats % 1)) ** 3;

  // What it's like to race to
  drawLeftPanel(ctx, 176);
  const course = state.gameMode === 'courses' && state.activeCourseId ? courseById(state.activeCourseId) : null;
  const secs = Math.round((chosen?.durationMs ?? 0) / 1000);
  const facts: Array<[string, string]> = [
    ['TEMPO', chosen?.bpm ? `${Math.round(chosen.bpm)} BPM` : '- BPM'],
    ['PACE', chosen?.bpm ? paceOf(chosen.bpm) : '-'],
    ['SONG LENGTH', chosen ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : '-:--'],
    ['COURSE', course ? course.name : chosen ? `${courseKm(chosen.durationMs).toFixed(1)} KM` : '- KM'],
  ];
  facts.forEach(([label, value], i) => {
    const y = PANEL.y + 17 + i * 46;
    neonText(ctx, `${label}:`, left, y, 10, 'cyan');
    fitted(ctx, value, left, y + 15, 16, 10, 152 - i * 8, 'white', 'label');
  });
  // Four lamps counting its beat
  for (let i = 0; i < 4; i++) {
    const on = beats !== null && Math.floor(beats % 4) === i;
    const x = left + 66 + i * 17;
    const lamp = on ? '#ffd14a' : '#3f4a86';
    drawGlass(ctx, `lamp${on}`, x, PANEL.y + 17, 11, 9, boxPoints(11, 9), { line: [lamp, lamp], fill: on ? '#ffb52e' : 'rgba(30, 36, 84, 0.8)', thick: 1, round: 2, glow: on ? 7 : 0 });
  }

  // Your lists
  drawRightPanel(ctx, inner);
  neonText(ctx, 'LISTS:', inner, PANEL.y + 19, 11, 'cyan');
  const at = musicSelectLayout();
  listsShown(view).forEach((list, i) => {
    const r = at.lists[i];
    const on = list === view.sourceIndex;
    if (on) {
      drawGlass(ctx, 'listRow', r.x, r.y, r.w, r.h, boxPoints(r.w, r.h), { line: ['#ffe27a', '#ffb02e'], fill: 'rgba(168, 100, 22, 0.5)', round: 5, thick: 1.5, glow: 6 });
      drawArrow(ctx, r.x + 19 + Math.max(0, Math.sin(t * 6)) * 2, r.y + r.h / 2, 8, 1);
    }
    fitted(ctx, view.sourceNames[list], on ? r.x + 28 : inner, r.y + r.h / 2 - 5.5, 11, 9, on ? r.w - 38 : SIDE, on ? 'gold' : 'white');
  });

  // The covers, the furthest first
  const middle = COVER.y + COVER.size / 2;
  const roomEachSide = mid - (left + 176) - 8;
  const cards = view.cards
    .map((card) => ({ card, off: card.offset + glide.by }))
    .sort((a, b) => Math.abs(b.off) - Math.abs(a.off));
  for (const { card, off } of cards) {
    const far = Math.min(SPOTS.length - 1.001, Math.abs(off));
    const a = SPOTS[Math.floor(far)];
    const b = SPOTS[Math.floor(far) + 1];
    const f = far % 1;
    const x = a.x + (b.x - a.x) * f;
    let size = a.size + (b.size - a.size) * f;
    if (x + size / 2 > roomEachSide + 24) continue;
    const isChosen = card.offset === 0;
    if (isChosen) size *= 1 + 0.018 * pulse;
    drawCover(ctx, card.cover, mid + Math.sign(off) * x, middle, size, a.light + (b.light - a.light) * f, isChosen);
  }
  if (!view.cards.length) drawCover(ctx, null, mid, middle, COVER.size, 1, true);
  if (view.cards.length > 1) {
    const nudge = Math.max(0, Math.sin(t * 6)) * 3;
    drawArrow(ctx, mid - COVER_HALF - 19 - nudge, middle, 12, -1);
    drawArrow(ctx, mid + COVER_HALF + 19 + nudge, middle, 12, 1);
  }

  // Its name
  const wide = Math.min(SCREEN_WIDTH - 120, 820);
  fitted(ctx, chosen?.title ?? (view.loading ? 'LOADING SONGS' : 'NO SONGS TO SHOW'), mid, 387, 25, 15, wide, 'gold', 'label', 'center');
  if (chosen) fitted(ctx, chosen.artist, mid, 421, 14, 10, wide, 'white', 'plain', 'center');

  // The dial; or what's happening, if there's something to say
  const say = view.signIn && !state.pad ? `TAP TO ${view.message}` : view.message;
  const w = say ? SAY_W : DIAL.w;
  const x = mid - w / 2;
  const tint = say ? '#ffd14a' : '#5fc4dd';
  drawGlass(ctx, say ? 'dialSay' : 'dial', x, DIAL.y, w, DIAL.h, [10, 0, w, 0, w - 10, DIAL.h, 0, DIAL.h], { line: [tint, tint], fill: 'rgba(17, 12, 48, 0.86)', thick: 1.5, round: 3, glow: 6 });
  if (say) {
    fitted(ctx, say, mid, DIAL.y + 7, 12, 9, w - 40, view.busy ? 'ice' : 'gold', 'plain', 'center');
    if (view.signIn && state.pad) drawPadButton(ctx, x + 28, DIAL.y + DIAL.h / 2, 20, state.pad, 'left');
  } else {
    const ticks = bake('dialTicks', w, DIAL.h, (g) => {
      for (let i = 0; i <= 40; i++) {
        const long = i % 5 === 0;
        g.fillStyle = long ? '#9becfb' : 'rgba(155, 236, 251, 0.45)';
        g.fillRect(24 + (i / 40) * (w - 48) - 0.5, DIAL.h / 2 - (long ? 6 : 3), 1, long ? 12 : 6);
      }
    });
    ctx.drawImage(ticks, x, DIAL.y, w, DIAL.h);
    const nx = x + 24 + glide.needle * (w - 48);
    ctx.fillStyle = '#ff4fa8';
    ctx.fillRect(nx - 1.25, DIAL.y + 3, 2.5, DIAL.h - 6);
    drawGlint(ctx, nx, DIAL.y + DIAL.h / 2, 34, 0.55 + 0.45 * pulse);
  }

  drawMenuBar(ctx, state.pad, { arrows: 'SONG', upDown: view.sourceNames.length > 1 ? 'LIST' : undefined, tip: 'SWIPE FOR SONGS', go: 'PLAY' });
}
