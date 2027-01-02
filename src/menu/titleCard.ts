import { courseById } from '../engine/arcadeCourses';
import { SCREEN_HEIGHT, SCREEN_WIDTH, TITLE_CARD_DURATION, TITLE_CARD_REVEAL_AT } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import type { GameState } from '../types';
import { bake } from './bake';
import { courseStill } from './courseClips';
import { boxPoints, drawBigSun, drawGlass, drawGlint } from './menuScene';
import { neonFit, neonText, neonWidth } from './neonType';

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
export const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;
export const easeIn = (t: number): number => clamp(t) ** 3;
/** Comes in a little too far, then settles */
export const overshoot = (t: number): number => {
  const u = clamp(t) - 1;
  return 1 + 2.65 * u ** 3 + 1.65 * u ** 2;
};

/** How far the slanted join between the two shutters leans either side of the middle */
const LEAN = 84;
const HORIZON = 372;
/** The picture on the left: a square cover (6 screen units to each of its pixels), or a course's view */
const COVER = { w: 228, h: 228 };
const VIEW = { w: 336, h: 189 };
const MIDDLE = 232;
/** The title's letters get smaller until it fits on two lines */
const TITLE_SIZES = [48, 42, 36, 30, 25];
const CHEQUER = 12;

/** The night behind the card, standing for both shutters once they've met */
const night = (): HTMLCanvasElement =>
  bake('cardNight', 120, 135, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 135);
    const split = HORIZON / SCREEN_HEIGHT;
    sky.addColorStop(0, '#0b0530');
    sky.addColorStop(split * 0.6, '#2c0f5c');
    sky.addColorStop(split - 0.002, '#b02f86');
    sky.addColorStop(split + 0.002, '#1a0940');
    sky.addColorStop(1, '#0a0424');
    g.fillStyle = sky;
    g.fillRect(0, 0, 120, 135);
  });

/** The neon floor's lines running away to the horizon */
const floorLines = (): HTMLCanvasElement =>
  bake(`cardFloor${SCREEN_WIDTH}`, SCREEN_WIDTH, SCREEN_HEIGHT - HORIZON, (g) => {
    const h = SCREEN_HEIGHT - HORIZON;
    const mid = SCREEN_WIDTH / 2;
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(255, 79, 168, 0.25)');
    fade.addColorStop(1, 'rgba(255, 79, 168, 0.75)');
    g.strokeStyle = fade;
    g.lineWidth = 1.2;
    g.beginPath();
    for (let i = -30; i <= 30; i++) {
      g.moveTo(mid + i * 26, 0);
      g.lineTo(mid + i * 150, h);
    }
    g.stroke();
  });

const chequers = (): HTMLCanvasElement =>
  bake('cardChequers', CHEQUER * 16, CHEQUER * 2, (g) => {
    for (let i = 0; i < 32; i++) {
      g.fillStyle = (i + Math.floor(i / 16)) % 2 ? '#14082e' : '#fdf6ff';
      g.fillRect((i % 16) * CHEQUER, Math.floor(i / 16) * CHEQUER, CHEQUER, CHEQUER);
    }
  });

/** The two slanted shutters, each slid `open` of the way off its side (0 = met in the middle) */
export function drawShutters(ctx: GpuContext, open: number): void {
  const mid = SCREEN_WIDTH / 2;
  const away = open * (mid + LEAN + 30);
  for (const side of [-1, 1]) {
    const x = mid + side * away;
    const edge = mid + side * (mid + LEAN + 40) + side * away;
    ctx.fillStyle = side < 0 ? '#0e0634' : '#150840';
    ctx.beginPath();
    ctx.moveTo(x + LEAN, 0);
    ctx.lineTo(x - LEAN, SCREEN_HEIGHT);
    ctx.lineTo(edge, SCREEN_HEIGHT);
    ctx.lineTo(edge, 0);
    ctx.closePath();
    ctx.fill();
    if (away < 1) continue;
    for (const [width, colour] of [[16, 0.22], [8, 0.5], [3, 1]] as const) {
      ctx.globalAlpha = colour;
      ctx.strokeStyle = width === 3 ? '#ffffff' : side < 0 ? '#2cf6ff' : '#ff4fa8';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x + LEAN, 0);
      ctx.lineTo(x - LEAN, SCREEN_HEIGHT);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

/** The neon night over the closed shutters (`lit` 0 to 1), its sun `sunIn` of the way up */
export function drawCardNight(ctx: GpuContext, t: number, lit: number, sunX: number, sunY: number, sunIn: number): void {
  if (lit <= 0) return;
  ctx.globalAlpha = lit;
  const sky = night();
  ctx.drawImage(sky, 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  if (lit === 1 && sunIn > 0) {
    drawBigSun(ctx, sunX, sunY + (1 - sunIn) * 220, 158, t);
    // It sets behind the floor
    const from = HORIZON / SCREEN_HEIGHT;
    ctx.drawImage(sky, 0, sky.height * from, sky.width, sky.height * (1 - from), 0, HORIZON, SCREEN_WIDTH, SCREEN_HEIGHT - HORIZON);
  }
  ctx.drawImage(floorLines(), 0, HORIZON, SCREEN_WIDTH, SCREEN_HEIGHT - HORIZON);
  ctx.fillStyle = '#ff4fa8';
  for (let i = 0; i < 9; i++) {
    // (Closer together the further off they are, always coming towards you)
    const near = ((i + ((t * 1.6) % 1)) / 9) ** 2.4;
    ctx.globalAlpha = lit * (0.25 + 0.5 * near);
    ctx.fillRect(0, HORIZON + near * (SCREEN_HEIGHT - HORIZON), SCREEN_WIDTH, 1 + near * 1.5);
  }
  ctx.globalAlpha = lit;
  ctx.fillStyle = '#ffd0ea';
  ctx.fillRect(0, HORIZON - 1, SCREEN_WIDTH, 2);
  // Streaks of light rushing past
  for (let i = 0; i < 9; i++) {
    const long = 130 + (i % 4) * 60;
    const x = SCREEN_WIDTH - ((t * (520 + (i % 3) * 230) + i * 217) % (SCREEN_WIDTH + long + 120));
    ctx.globalAlpha = lit * 0.3;
    ctx.fillStyle = i % 2 ? '#ff4fa8' : '#2cf6ff';
    ctx.fillRect(x, 24 + i * 37, long, 1.5);
  }
  ctx.globalAlpha = 1;
}

/** A finish line rolling along, between two gold lines */
export function drawChequers(ctx: GpuContext, t: number, y: number): void {
  const strip = chequers();
  const long = CHEQUER * 16;
  for (let x = -((t * 150) % long); x < SCREEN_WIDTH; x += long) ctx.drawImage(strip, x, y, long, CHEQUER * 2);
  ctx.fillStyle = '#ffd14a';
  ctx.fillRect(0, y - 3, SCREEN_WIDTH, 3);
  ctx.fillRect(0, y + CHEQUER * 2, SCREEN_WIDTH, 6);
}

interface TitleLines {
  key: string;
  lines: string[];
  size: number;
}
let laid: TitleLines | null = null;
/** The title on one line or two, as big as fits across `room` */
function layTitle(title: string, room: number): TitleLines {
  const key = `${title}|${room}`;
  if (laid?.key === key) return laid;
  const words = title.trim().split(/\s+/);
  const wide = (text: string, size: number): number => neonWidth(text, size, 'title') + size * 0.35;
  for (const size of TITLE_SIZES) {
    const lines = [''];
    for (const word of words) {
      const last = lines[lines.length - 1];
      const more = last ? `${last} ${word}` : word;
      if (!last || wide(more, size) <= room) lines[lines.length - 1] = more;
      else lines.push(word);
    }
    if (lines.length <= 2 && lines.every((line) => wide(line, size) <= room)) return (laid = { key, lines, size });
  }
  // Too long even at the smallest: fill the first line, then cut the second short
  const size = TITLE_SIZES[TITLE_SIZES.length - 1];
  let first = 1;
  while (first < words.length && wide(words.slice(0, first + 1).join(' '), size) <= room) first++;
  const rest = words.slice(first).join(' ');
  if (rest && wide(words.slice(0, first).join(' '), size) <= room) {
    return (laid = { key, lines: [words.slice(0, first).join(' '), neonFit(rest, size, size, room, 'title').text], size });
  }
  const fit = neonFit(title, size, 18, room, 'title');
  return (laid = { key, lines: [fit.text], size: fit.size });
}

/**
 * The card between picking a song (or course) and the starting grid. Two slanted shutters slam
 * shut over the menu, the picture and title land on a neon night, then the shutters part, each
 * carrying its half away, as the car slides onto the grid.
 */
export function renderTitleCard(ctx: GpuContext, state: GameState): void {
  const card = state.titleCard;
  if (!card || card.age >= TITLE_CARD_DURATION) return;
  const { age } = card;
  const since = age - TITLE_CARD_REVEAL_AT;
  const leaving = since >= 0;
  const t = state.time;

  drawShutters(ctx, leaving ? easeIn(since / 0.5) : 1 - easeOut(age / 0.34));
  // Nothing on it: opening after the results
  if (!card.title) {
    drawCardNight(ctx, t, leaving ? 1 - clamp(since / 0.14) : 1, 0, 0, 0);
    return;
  }

  const course = card.course ? courseById(card.course) : null;
  const view = card.song !== null && course ? courseStill(course.id) : null;
  const art = view ? VIEW : COVER;
  const gap = 42;
  const room = Math.min(500, SCREEN_WIDTH - art.w - gap - 110);
  const title = layTitle(card.title, room);
  const by = neonFit(card.artist, 17, 11, room, 'label');
  const chips = [card.song ?? (course ? course.name : 'OPEN ROAD'), `${card.km.toFixed(1)} KM`, card.bpm ? `${Math.round(card.bpm)} BPM` : '']
    .filter(Boolean)
    .map((words) => {
      const fit = neonFit(words, 11, 9, 210);
      return { ...fit, w: Math.ceil(neonWidth(fit.text, fit.size)) + 30 };
    });
  // (Picture and words together, in the middle of the screen)
  const wide = Math.max(
    ...title.lines.map((line) => neonWidth(line, title.size, 'title') + title.size * 0.35),
    neonWidth(by.text, by.size, 'label'),
    chips.reduce((sum, chip) => sum + chip.w + 10, -10),
  );
  const artX = (SCREEN_WIDTH - art.w - gap - wide) / 2 + art.w / 2;
  const textX = artX + art.w / 2 + gap;

  // The night comes up once they've met, and is gone before they part
  const lit = leaving ? 1 - clamp(since / 0.14) : clamp((age - 0.3) / 0.2);
  drawCardNight(ctx, t, lit, artX, MIDDLE, easeOut((age - 0.28) / 0.4));

  // The picture leaves to the left and the words to the right, ahead of the shutters
  const gone = leaving ? easeIn(since / 0.3) : 0;
  const offL = -gone * (artX + art.w);
  const offR = gone * (SCREEN_WIDTH - textX + 80);

  const artIn = overshoot((age - 0.16) / 0.38);
  if (artIn > 0.01) {
    const k = artIn * (leaving ? 1 : 1 + state.beatPulse * 0.025);
    const ax = artX + offL - (1 - clamp(artIn)) * 220;
    ctx.save();
    ctx.translate(ax, MIDDLE);
    ctx.scale(k, k);
    drawGlass(ctx, view ? 'cardView' : 'cardCover', -art.w / 2, -art.h / 2, art.w, art.h, boxPoints(art.w, art.h), { line: ['#ffe27a', '#ffa62e'], fill: '#0c0826', round: 3, thick: 5, glow: 18 });
    if (view) ctx.drawImage(view, -art.w / 2, -art.h / 2, art.w, art.h);
    else if (card.cover) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(card.cover, -art.w / 2, -art.h / 2, art.w, art.h);
      ctx.imageSmoothingEnabled = true;
    } else neonText(ctx, 'BEAT FM', 0, -14, 28, 'chrome', 'label', 'center');
    ctx.restore();
  }

  // Its name, then whose it is, then what's ahead
  const step = title.size * 1.34;
  const tall = 34 + title.lines.length * step + 30 + 30;
  const top = MIDDLE - tall / 2;
  const slide = (from: number): number => offR + (1 - easeOut((age - from) / 0.32)) * (SCREEN_WIDTH - textX + 80);

  const x0 = textX + slide(0.16);
  if (x0 < SCREEN_WIDTH + 60) {
    const eyebrow = card.song === null ? 'NOW PLAYING' : 'NEXT COURSE';
    const w = neonText(ctx, eyebrow, x0, top, 16, 'gold', 'label');
    // A little equaliser, dancing
    for (let i = 0; i < 7; i++) {
      const h = 3 + 11 * Math.abs(Math.sin(t * (5 + (i % 3) * 1.7) + i * 1.9)) * (0.6 + 0.4 * state.beatPulse);
      ctx.fillStyle = i % 2 ? '#ff6ec0' : '#5ff2ff';
      ctx.fillRect(x0 + w + 14 + i * 6, top + 15 - h, 4, h);
    }
  }
  title.lines.forEach((line, i) => {
    const x = textX + slide(0.2 + i * 0.05);
    if (x < SCREEN_WIDTH + 60) neonText(ctx, line, x, top + 34 + i * step, title.size, 'chrome', 'title');
  });
  const below = top + 34 + title.lines.length * step + 4;
  const x1 = textX + slide(0.3);
  if (x1 < SCREEN_WIDTH + 60) {
    neonText(ctx, by.text, x1, below, by.size, 'ice', 'label');
  }
  let cx = textX + slide(0.36);
  for (const chip of chips) {
    if (cx < SCREEN_WIDTH + 60) {
      drawGlass(ctx, 'cardChip', cx, below + 32, chip.w, 26, [8, 0, chip.w, 0, chip.w - 8, 26, 0, 26], { line: ['#4fd8ee', '#4fd8ee'], fill: 'rgba(17, 12, 48, 0.85)', thick: 1.5, round: 3, glow: 5 });
      neonText(ctx, chip.text, cx + chip.w / 2, below + 40, chip.size, 'white', 'plain', 'center');
    }
    cx += chip.w + 10;
  }

  // A finish line rolling along the bottom
  const rise = leaving ? 1 - easeIn(since / 0.3) : easeOut((age - 0.3) / 0.3);
  if (rise > 0) drawChequers(ctx, t, SCREEN_HEIGHT - 30 * rise);

  // A light crossing the title, and the flash as the shutters meet
  if (!leaving) {
    const along = (age - 0.75) / 0.7;
    if (along > 0 && along < 1) drawGlint(ctx, textX + along * Math.min(room, neonWidth(title.lines[0], title.size, 'title')), top + 40, 90, Math.sin(along * Math.PI));
  }
  if (age >= 0.3 && age < 0.52) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 226, 246, ${(0.5 * (1 - (age - 0.3) / 0.22) ** 2).toFixed(3)})`;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    ctx.globalCompositeOperation = 'source-over';
  }
}
