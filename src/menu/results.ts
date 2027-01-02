import { courseById } from '../engine/arcadeCourses';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../engine/constants';
import { RESULTS_AT, RESULTS_OUT, RESULT_CUES as CUE, raceOver } from '../engine/finish';
import { type Medal, formatDelta, stageMarks } from '../engine/par';
import type { GpuContext } from '../engine/pixiContext';
import { ROUTE_NAMES } from '../engine/route';
import { HYPER_TIER, TIERS } from '../engine/score';
import type { GameState, Track } from '../types';
import { bake } from './bake';
import { type Rect, barButtons, drawMenuBar } from './menuParts';
import { drawResultDriver, moodFor } from './resultDriver';
import { boxPoints, drawGlass, drawGlint } from './menuScene';
import { type NeonInk, type NeonStyle, neonFit, neonText, neonWidth } from './neonType';
import { drawCardNight, drawChequers, drawShutters, easeIn, easeOut, overshoot } from './titleCard';

const clamp = (v: number): number => Math.max(0, Math.min(1, v));

/** Where your driver stands, and the left and width of the words, from the middle of the screen */
const ART = { x: -286 };
/** The medal (or the stopwatch) at their side, and under their feet how you did and the song */
const BADGE = { x: -118, y: 336 };
const VERDICT = { y: 405 };
const SONG = { y: 456, cover: 28 };
const WORDS = { x: -108, w: 540 };
const TABLE = { y: 188, row: 25 };
const STAT = { y: 332, w: 172, h: 48, gap: 12 };
const METAL: Record<Medal, readonly [string, string, string, string]> = {
  gold: ['#fff6c0', '#ffc93c', '#c97a10', '#7a4204'],
  silver: ['#ffffff', '#c9d6ea', '#7f8fb0', '#3f4a68'],
  bronze: ['#ffdcb8', '#e0894a', '#9a4a1c', '#54230a'],
};

/** "1:50.07" */
export function raceTimeText(seconds: number): string {
  const cs = Math.floor(seconds * 100 + 1e-6);
  return `${Math.floor(cs / 6000)}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

/** Where everything you can press is, for the screen's width now */
export function resultsLayout(): { all: Rect; go: Rect; back: Rect } {
  return { all: { x: 0, y: 0, w: SCREEN_WIDTH, h: 480 }, ...barButtons() };
}

/** Changing numbers, each in a space of its own so they don't jiggle about. Returns how wide they are */
function rolling(ctx: GpuContext, text: string, x: number, y: number, size: number, ink: NeonInk, style: NeonStyle): number {
  const cell = neonWidth('0', size, style) + size * 0.16;
  // (Its first number right up against the left)
  let at = x - (cell - neonWidth(text[0], size, style)) / 2;
  for (const c of text) {
    const w = c >= '0' && c <= '9' ? cell : cell * 0.5;
    neonText(ctx, c, at + w / 2, y, size, ink, style, 'center');
    at += w;
  }
  return at - x;
}

/** A medal on a chequered ribbon, twice game size */
const medalPicture = (medal: Medal): HTMLCanvasElement =>
  bake(`medal${medal}`, 120, 150, (g) => {
    const [light, main, dark, deep] = METAL[medal];
    for (const side of [-1, 1]) {
      g.save();
      g.translate(60, 84);
      g.rotate(side * 0.34);
      g.fillStyle = side < 0 ? '#ff2a85' : '#2cb8e8';
      g.fillRect(-15, -84, 30, 74);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = (i + Math.floor(i / 2)) % 2 ? '#14082e' : '#fdf6ff';
        g.fillRect(-5 + (i % 2) * 5, -84 + Math.floor(i / 2) * 10, 5, 10);
      }
      g.restore();
    }
    const disc = (r: number, fill: string | CanvasGradient): void => {
      g.beginPath();
      g.arc(60, 92, r, 0, Math.PI * 2);
      g.fillStyle = fill;
      g.fill();
    };
    g.shadowColor = main;
    g.shadowBlur = 16;
    disc(46, deep);
    g.shadowBlur = 0;
    const rim = g.createLinearGradient(22, 50, 98, 134);
    rim.addColorStop(0, light);
    rim.addColorStop(0.45, main);
    rim.addColorStop(1, dark);
    disc(44, rim);
    disc(35, dark);
    const face = g.createLinearGradient(30, 60, 90, 126);
    face.addColorStop(0, main);
    face.addColorStop(0.5, light);
    face.addColorStop(0.56, main);
    face.addColorStop(1, dark);
    disc(33, face);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 10 : 24;
      g.lineTo(60 + Math.cos(a) * r, 92 + Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = deep;
    g.fill();
    g.translate(-1.5, -2);
    g.fillStyle = light;
    g.fill();
  });

/** A stopwatch run down to nothing, twice game size */
const stopwatch = (): HTMLCanvasElement =>
  bake('stopwatch', 120, 150, (g) => {
    const disc = (r: number, fill: string | CanvasGradient): void => {
      g.beginPath();
      g.arc(60, 88, r, 0, Math.PI * 2);
      g.fillStyle = fill;
      g.fill();
    };
    const metal = g.createLinearGradient(18, 20, 102, 134);
    metal.addColorStop(0, '#ffffff');
    metal.addColorStop(0.45, '#a9b6d6');
    metal.addColorStop(1, '#4a5580');
    g.fillStyle = metal;
    g.fillRect(53, 26, 14, 20);
    g.fillRect(45, 16, 30, 13);
    g.save();
    g.translate(60, 88);
    g.rotate(0.72);
    g.fillRect(-6, -58, 12, 14);
    g.restore();
    g.shadowColor = '#ff2a55';
    g.shadowBlur = 16;
    disc(46, '#3f4a68');
    g.shadowBlur = 0;
    disc(44, metal);
    disc(36, '#14082e');
    g.beginPath();
    g.moveTo(60, 88);
    g.arc(60, 88, 32, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 42, 85, 0.35)';
    g.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 3 ? 29 : 26;
      g.strokeStyle = i % 3 ? '#8fa0cc' : '#ffffff';
      g.lineWidth = i % 3 ? 2 : 3.5;
      g.beginPath();
      g.moveTo(60 + Math.cos(a) * r, 88 + Math.sin(a) * r);
      g.lineTo(60 + Math.cos(a) * 33, 88 + Math.sin(a) * 33);
      g.stroke();
    }
    // (Its hand back at the top)
    g.strokeStyle = '#ff2a55';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(60, 94);
    g.lineTo(60, 62);
    g.stroke();
    disc(6, '#ffffff');
  });

/** True once the results cover everything */
export const resultsShut = (state: GameState): boolean => raceOver(state) && state.finishAge > RESULTS_AT + CUE.shut + 0.15;

/**
 * The results: the title card's shutters slam over the finish, then your time counts up and the
 * stages, the run's numbers and your medal land one after another.
 */
export function renderResults(ctx: GpuContext, state: GameState, track: Track): void {
  const age = state.finishAge - RESULTS_AT;
  if (!raceOver(state) || age < 0) return;
  // (Or rolled to a stop, out of time)
  const made = state.phase === 'finished';
  const marks = made ? [] : stageMarks(track, state);
  const t = state.time;
  const mid = SCREEN_WIDTH / 2;
  const log = state.raceLog;
  const result = state.parResult;
  const course = track.arcadeCourse ? courseById(track.arcadeCourse.id) : null;
  const out = state.finishLeave === null ? 0 : easeIn(state.finishLeave / RESULTS_OUT);
  const offL = -out * (mid + 60);
  const offR = out * (mid + 140);

  drawShutters(ctx, 1 - easeOut(age / 0.34));
  const artX = mid + ART.x;
  drawCardNight(ctx, t, clamp((age - CUE.shut) / 0.2), artX, 196, easeOut((age - CUE.shut) / 0.4) * (1 - out));
  if (age >= 0.3 && age < 0.52) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 226, 246, ${(0.5 * (1 - (age - 0.3) / 0.22) ** 2).toFixed(3)})`;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    ctx.globalCompositeOperation = 'source-over';
  }

  // --- Your driver, in front of the sun
  const since = age - CUE.medal;
  const medal = result?.medal ?? null;
  const onX = artX - (1 - easeOut((age - 0.3) / 0.38)) * (artX + 200);
  drawResultDriver(ctx, onX + offL, t, state.beatPulse, moodFor(made, medal, state.newBestRecord), age - 0.3, since);

  // --- The medal, stamped on
  if (since > 0 && result) {
    const land = clamp(since / 0.16);
    const words = easeOut((since - 0.1) / 0.25);
    const x = artX + offL;
    if (medal) {
      const k = (1 + 1.6 * (1 - land) ** 2) * 0.78;
      ctx.globalAlpha = land;
      ctx.drawImage(medalPicture(medal), x + BADGE.x - 60 * k, BADGE.y - 75 * k, 120 * k, 150 * k);
      ctx.globalAlpha = 1;
      if (since > 0.16) drawGlint(ctx, x + BADGE.x + 16, BADGE.y - 10, 60, Math.max(0, Math.sin((since - 0.16) * 2.4)) ** 2);
    }
    ctx.globalAlpha = words;
    const title = neonFit(medal ? `${medal} MEDAL` : 'NO MEDAL', 22, 14, 230, 'label');
    neonText(ctx, title.text, x + (1 - words) * 30, VERDICT.y, title.size, medal === 'gold' ? 'gold' : medal === 'silver' ? 'ice' : medal ? 'pink' : 'dim', 'label', 'center');
    const next = result.next;
    neonText(ctx, next ? `${next.medal} IS ${raceTimeText(next.time)}` : result.bonus > 0 ? `TIME BONUS +${result.bonus}` : 'AS GOOD AS IT GETS', x + (1 - words) * 30, VERDICT.y + 28, 11, 'white', 'plain', 'center');
    ctx.globalAlpha = 1;
  }

  if (since > 0 && !made) {
    const land = clamp(since / 0.16);
    const words = easeOut((since - 0.1) / 0.25);
    const x = artX + offL;
    const k = (1 + 1.6 * (1 - land) ** 2) * 0.78;
    // It rings for a moment as it lands
    const ring = Math.sin(since * 70) * 0.16 * clamp(1 - (since - 0.16) / 0.5) * land;
    ctx.save();
    ctx.globalAlpha = land;
    ctx.translate(x + BADGE.x, BADGE.y);
    ctx.rotate(ring);
    ctx.drawImage(stopwatch(), -60 * k, -75 * k, 120 * k, 150 * k);
    ctx.restore();
    const at = x + (1 - words) * 30;
    const done = state.timeoutCompletion;
    ctx.globalAlpha = words;
    neonText(ctx, done >= 0.85 ? 'SO CLOSE!' : done >= 0.5 ? 'OVER HALFWAY' : 'OUT OF TIME', at, VERDICT.y, 22, 'pink', 'label', 'center');
    neonText(ctx, `${(log.kmToGo ?? 0).toFixed(1)} KM FROM THE LINE`, at, VERDICT.y + 28, 11, 'white', 'plain', 'center');
    ctx.globalAlpha = 1;
  }

  // --- The song you raced to
  const songIn = easeOut((age - 0.45) / 0.3);
  if (log.song && songIn > 0) {
    const side = log.song.cover ? SONG.cover + 10 : 0;
    const name = neonFit(log.song.title, 13, 9, 280 - side, 'label');
    const by = neonFit(log.song.artist, 9, 8, 280 - side);
    const wide = side + Math.max(neonWidth(name.text, name.size, 'label'), neonWidth(by.text, by.size));
    const x = artX + offL - (1 - songIn) * (artX + 200) - wide / 2;
    if (log.song.cover) {
      ctx.fillStyle = '#ffa62e';
      ctx.fillRect(x - 1.5, SONG.y - 1.5, SONG.cover + 3, SONG.cover + 3);
      ctx.drawImage(log.song.cover, x, SONG.y, SONG.cover, SONG.cover);
    }
    neonText(ctx, name.text, x + side, SONG.y + 1, name.size, 'white', 'label');
    neonText(ctx, by.text, x + side, SONG.y + 18, by.size, 'cyan');
  }

  // --- Where you finished, and in what time
  const from = (at: number): number => mid + WORDS.x + offR + (1 - easeOut((age - at) / 0.32)) * (mid + 140);
  const off = SCREEN_WIDTH + 80;
  const x0 = from(0.34);
  if (x0 < off) {
    const fw = neonText(ctx, made ? 'FINISH' : 'TIME OVER', x0, 26, 16, made ? 'gold' : 'pink', 'label');
    neonText(ctx, !made ? `STAGE ${log.splits.length + 1} OF ${marks.length + 1}` : track.arcadeCourse ? 'COURSE COMPLETE' : 'GOAL REACHED', x0 + fw + 16, 30, 11, 'cyan');
    if (state.newBestRecord && since > 0.35) {
      const pop = overshoot((since - 0.35) / 0.25);
      const rw = 158;
      ctx.save();
      ctx.translate(x0 + WORDS.w - rw / 2, 37);
      ctx.scale(pop, pop);
      drawGlass(ctx, 'record', -rw / 2, -14, rw, 28, [8, 0, rw, 0, rw - 8, 28, 0, 28], { line: ['#ff6ec0', '#ff2a85'], fill: 'rgba(255, 42, 133, 0.5)', thick: 1.5, round: 3, glow: 10 });
      neonText(ctx, 'NEW RECORD!', 0, -6, 13, Math.floor(t * 5) % 2 ? 'white' : 'gold', 'label', 'center');
      ctx.restore();
    }
    const name = neonFit(course ? course.name : ROUTE_NAMES[state.routeId], 34, 22, WORDS.w - 20, 'title');
    neonText(ctx, name.text, x0, 52, name.size, 'chrome', 'title');
  }
  const x1 = from(CUE.time - 0.15);
  if (x1 < off) {
    const counted = clamp((age - CUE.time) / (CUE.timeDone - CUE.time));
    const done = counted >= 1;
    const kick = done ? 1 + 0.12 * (1 - clamp((age - CUE.timeDone) / 0.18)) ** 2 : 1;
    ctx.save();
    ctx.translate(x1, 130);
    ctx.scale(kick, kick);
    const got = state.timeoutCompletion * easeOut(counted);
    const tw = made
      ? rolling(ctx, raceTimeText(state.raceTime * easeOut(counted)), 0, -24, 46, 'gold', 'title')
      : rolling(ctx, String(Math.floor(got * 100)), 0, -24, 46, 'pink', 'title');
    if (!made) neonText(ctx, '%', tw + 4, -24, 46, 'pink', 'title');
    ctx.restore();
    if (!made) {
      // The road to the line: how much of it you did, and where each stage ends
      const bx = x1 + 180;
      const bw = WORDS.w - 194;
      ctx.fillStyle = '#0c0826';
      ctx.fillRect(bx - 3, 111, bw + 6, 18);
      ctx.fillStyle = '#4fd8ee';
      ctx.fillRect(bx - 3, 110, bw + 6, 1.5);
      ctx.fillRect(bx - 3, 128, bw + 6, 1.5);
      const fill = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      fill.addColorStop(0, '#ff2a85');
      fill.addColorStop(1, '#ffd14a');
      ctx.fillStyle = fill;
      ctx.fillRect(bx, 114, bw * got, 12);
      for (const mark of marks) {
        ctx.fillStyle = mark <= got ? '#ffffff' : '#7f6fc0';
        ctx.fillRect(bx + bw * mark - 1, 111, 2, 18);
      }
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = (i + Math.floor(i / 2)) % 2 ? '#14082e' : '#fdf6ff';
        ctx.fillRect(bx + bw - 9 + (i % 2) * 6, 111 + Math.floor(i / 2) * 6, 6, 6);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + bw * got - 1.5, 107, 3, 26);
      neonText(ctx, 'RACE TIME:', bx, 142, 10, 'cyan');
      neonText(ctx, raceTimeText(state.raceTime), bx + 82, 140, 13, 'white', 'label');
    } else if (done) {
      const fade = clamp((age - CUE.timeDone) / 0.2);
      const fx = x1 + tw + 30;
      ctx.globalAlpha = fade;
      const rows: Array<[string, string, string, NeonInk]> = [];
      if (result) rows.push(['GOLD', raceTimeText(result.gold), formatDelta(result.delta), result.delta <= 0 ? 'cyan' : 'pink']);
      if (log.best !== null) rows.push(['BEST', raceTimeText(log.best), formatDelta(state.raceTime - log.best), state.raceTime <= log.best ? 'cyan' : 'pink']);
      rows.forEach(([label, time, delta, ink], i) => {
        const y = (rows.length > 1 ? 112 : 124) + i * 24;
        neonText(ctx, `${label}:`, fx, y + 2, 10, 'cyan');
        neonText(ctx, time, fx + 50, y, 13, 'white', 'label');
        neonText(ctx, delta, fx + 150, y, 13, ink, 'label');
      });
      ctx.globalAlpha = 1;
    }
  }

  // --- Each stage's time, and how you stood against gold at its end
  const rows: Array<{ name: string; time: number | null; delta: number | null }> = [...log.splits];
  if (!made) {
    const names = track.arcadeCourse?.stageNames;
    for (let i = rows.length; i <= marks.length; i++) {
      rows.push({ name: names?.[i] ?? (i === log.splits.length ? ROUTE_NAMES[state.routeId] : '???'), time: null, delta: null });
    }
  }
  const tableH = 30 + rows.length * TABLE.row;
  const x2 = from(CUE.splits - 0.25);
  if (x2 < off) {
    drawGlass(ctx, 'resTable', x2 - 14, TABLE.y - 8, WORDS.w + 14, tableH, boxPoints(WORDS.w + 14, tableH), { line: ['#7fe9d0', '#f264e6'], thick: 1.5, round: 6, glow: 6 });
    neonText(ctx, 'STAGE', x2, TABLE.y, 9, 'cyan');
    neonText(ctx, 'TIME', x2 + 390, TABLE.y, 9, 'cyan', 'plain', 'right');
    neonText(ctx, 'GOLD PACE', x2 + WORDS.w - 14, TABLE.y, 9, 'cyan', 'plain', 'right');
  }
  rows.forEach((row, i) => {
    const x = from(CUE.splits + i * CUE.split - 0.1);
    if (x >= off) return;
    const y = TABLE.y + 19 + i * TABLE.row;
    neonText(ctx, String(i + 1), x, y, 13, 'gold', 'label');
    const name = neonFit(row.name, 13, 9, 250, 'label');
    neonText(ctx, name.text, x + 26, y + (13 - name.size) / 2, name.size, i > log.splits.length ? 'dim' : 'white', 'label');
    if (row.time === null) neonText(ctx, i === log.splits.length ? 'OUT OF TIME' : '-', x + 390, y, 13, i === log.splits.length ? 'pink' : 'dim', 'label', 'right');
    else neonText(ctx, raceTimeText(row.time), x + 390, y, 13, 'ice', 'label', 'right');
    if (row.delta !== null) neonText(ctx, formatDelta(row.delta), x + WORDS.w - 14, y, 13, row.delta <= 0 ? 'cyan' : 'pink', 'label', 'right');
  });

  // --- The run's numbers
  const counting = clamp((age - CUE.stats) / 0.55);
  const stats: Array<[string, string]> = [
    ['SCORE', String(Math.round(state.score * easeOut(counting))).padStart(6, '0')],
    ['TOP SPEED', `${Math.round(log.topSpeed)} KM/H`],
    ['GROOVE', TIERS[Math.min(state.boostTier, HYPER_TIER)].name],
    ['NOTES', String(state.pickupCount)],
    ['PERFECT BOOSTS', String(log.perfects)],
    ['CLOSE CALLS', String(log.closeCalls)],
  ];
  stats.forEach(([label, value], i) => {
    const x = from(CUE.stats + i * CUE.stat) - 14 + (i % 3) * (STAT.w + STAT.gap);
    if (x >= off) return;
    const y = STAT.y + Math.floor(i / 3) * (STAT.h + 10);
    drawGlass(ctx, 'resStat', x, y, STAT.w, STAT.h, [10, 0, STAT.w, 0, STAT.w - 10, STAT.h, 0, STAT.h], { line: ['#4fd8ee', '#4fd8ee'], thick: 1.5, round: 3, glow: 5 });
    neonText(ctx, `${label}:`, x + 16, y + 9, 9, 'cyan');
    if (i === 0) rolling(ctx, value, x + 16, y + 24, 16, 'gold', 'label');
    else {
      const fit = neonFit(value, 16, 10, STAT.w - 34, 'label');
      neonText(ctx, fit.text, x + 16, y + 24 + (16 - fit.size) / 2, fit.size, 'white', 'label');
    }
  });

  // --- The finish line rolling by, and what you can press
  const rise = easeOut((age - 0.3) / 0.3) * (1 - out);
  if (rise > 0) {
    drawChequers(ctx, t, SCREEN_HEIGHT - 30 * rise);
    ctx.save();
    ctx.translate(0, (1 - rise) * 80);
    // (Words over the chequers would be hard to read)
    ctx.fillStyle = '#0c0826';
    ctx.beginPath();
    ctx.moveTo(mid - 292, 509);
    ctx.lineTo(mid + 292, 509);
    ctx.lineTo(mid + 301, SCREEN_HEIGHT);
    ctx.lineTo(mid - 301, SCREEN_HEIGHT);
    ctx.closePath();
    ctx.fill();
    drawMenuBar(ctx, state.pad, { tip: !made ? 'ONE MORE GO?' : course ? 'BEAT YOUR TIME?' : 'WHERE NEXT?', go: !log.again ? 'NEW SONG' : made ? 'AGAIN' : 'RETRY', back: course ? 'COURSES' : 'MENU' });
    ctx.restore();
  }
  const fps = state.frameReport;
  if (fps && out === 0 && since > 0.5) {
    const text = [`AVERAGE ${Math.round(fps.average)} FPS`, `SLOWEST 1% ${Math.round(fps.low)}`, fps.zone ? `WORST: ${fps.zone.name} ${Math.round(fps.zone.fps)}` : '', fps.pixels].filter(Boolean).join('  ·  ');
    neonText(ctx, text, mid, 466, 8, 'dim', 'plain', 'center');
  }
}
