import type { ForkChoice, GameState, RouteId, Track } from '../types';
import { SEGMENT_LENGTH } from './constants';
import { START_LINE_SEGMENT } from './course';
import { FINISH_ROUTES, nextRouteId, roadDifficulty } from './route';

/**
 * PAR: the time a very good run takes to the finish.
 *
 * Before a race, a "par driver" (the autopilot, with no traffic and nothing drawn) drives
 * every path to every finish using the game's own physics. On a song's course each finish
 * line is then put where the par driver is when the song ends, so par is the song: a run
 * as good as the par driver crosses the line on the last note. On the hand-made course the
 * finish lines stay put and par is how long the par driver took.
 *
 * The par driver never boosts on the beat, so a good player beats it: par is worth silver,
 * and gold is a set share under it. Its progress is kept as it goes, sped up to gold's pace,
 * so the HUD can show how far ahead or behind the gold time you are.
 */

/** Seconds between samples of the par driver's progress */
export const PAR_TRACE_STEP = 0.25;

export interface TrackPar {
  /** Par for each finish route, in seconds from GO */
  seconds: Partial<Record<RouteId, number>>;
  /**
   * The par driver's progress (segments from the start of the course) every
   * PAR_TRACE_STEP seconds, on the way to each finish
   */
  traces: Partial<Record<RouteId, Float32Array>>;
}

export type Medal = 'gold' | 'silver' | 'bronze';

/** Gold is this share under par... */
const GOLD_UNDER = 0.09;
/** ...or these where there are fewer drifts to boost out of: the novice course, and OutRun's roads */
const GOLD_UNDER_NOVICE = 0.06;
const GOLD_UNDER_OUTRUN = 0.05;
/** Silver is par or better, and bronze within this share over it */
const BRONZE_WITHIN = 0.15;
/** Points for each second under par, times the score multiplier */
export const PAR_BONUS_PER_SECOND = 1000;

export interface ParResult {
  /** The time to beat for gold */
  gold: number;
  /** Your time minus gold's: negative is under it */
  delta: number;
  medal: Medal | null;
  bonus: number;
  /** The next medal up, and the time it takes (null with gold) */
  next: { medal: Medal; time: number } | null;
}

/** Progress along the whole course (segments from the start of the shared road) */
export function courseProgress(track: Track, state: GameState): number {
  return track.offset[state.routeId] + state.position / SEGMENT_LENGTH;
}

/**
 * The finish you're heading for: your road, the side you're leaning to at the next fork,
 * then the left road at any forks after that (every path shares the road you're on, so
 * the par driver's times agree up to the next fork whichever finish is picked).
 */
export function headingFor(track: Track, routeId: RouteId, forkChoice: ForkChoice): RouteId {
  let id = routeId;
  let choice = forkChoice;
  for (let guard = 0; guard < 8; guard++) {
    const next = nextRouteId(track, id, choice);
    if (!next) break;
    id = next;
    choice = 'left';
  }
  return id;
}

/** When (seconds from GO) the par driver got to `progress`; Infinity if it never did */
export function parTimeAt(trace: Float32Array, progress: number): number {
  if (trace.length === 0) return Infinity;
  if (progress <= trace[0]) return 0;
  if (progress > trace[trace.length - 1]) return Infinity;
  let lo = 0;
  let hi = trace.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (trace[mid] < progress) lo = mid;
    else hi = mid;
  }
  const span = trace[hi] - trace[lo];
  const t = span > 0 ? (progress - trace[lo]) / span : 0;
  return (lo + t) * PAR_TRACE_STEP;
}

/** Gold's time as a share of par */
function goldShare(track: Track): number {
  if (!track.arcadeCourse) return 1 - GOLD_UNDER_OUTRUN;
  return 1 - (track.arcadeCourse.difficulty < -0.5 ? GOLD_UNDER_NOVICE : GOLD_UNDER);
}

/** The time to beat for gold at the finish you're heading for (or have crossed) */
export function goldFor(track: Track, state: GameState): number | null {
  const par = parFor(track, state);
  return par === null ? null : par * goldShare(track);
}

/** Par for the finish you're heading for (or have crossed) */
export function parFor(track: Track, state: GameState): number | null {
  const par = track.par;
  if (!par) return null;
  return par.seconds[headingFor(track, state.routeId, state.forkChoice)] ?? null;
}

/**
 * How far behind gold's pace you are right now, in seconds (negative = ahead): your race
 * time minus when a run on course for the gold time would be where you are.
 */
export function goldDelta(track: Track, state: GameState): number | null {
  const trace = track.par?.traces[headingFor(track, state.routeId, state.forkChoice)];
  if (!trace) return null;
  const parTime = parTimeAt(trace, courseProgress(track, state));
  return Number.isFinite(parTime) ? state.raceTime - parTime * goldShare(track) : null;
}

export function medalFor(track: Track, time: number, par: number): Medal | null {
  if (time <= par * goldShare(track)) return 'gold';
  if (time <= par) return 'silver';
  if (time <= par * (1 + BRONZE_WITHIN)) return 'bronze';
  return null;
}

/** Scores a finished run against par: medal and the bonus for time under par */
export function parResult(track: Track, time: number, par: number, multiplier: number): ParResult {
  const under = Math.max(0, par - time);
  const bonus = Math.round((under * PAR_BONUS_PER_SECOND * multiplier) / 10) * 10;
  const gold = par * goldShare(track);
  const medal = medalFor(track, time, par);
  const next =
    medal === 'gold'
      ? null
      : medal === 'silver'
        ? { medal: 'gold' as const, time: gold }
        : medal === 'bronze'
          ? { medal: 'silver' as const, time: par }
          : { medal: 'bronze' as const, time: par * (1 + BRONZE_WITHIN) };
  return { gold, delta: time - gold, medal, bonus, next };
}

/** "+1.24" / "-0.80", seconds against the time to beat */
export function formatDelta(delta: number): string {
  const sign = delta < 0 ? '-' : '+';
  return `${sign}${Math.abs(delta).toFixed(2)}`;
}

/** Every finish route on the track (for the par driver) */
export function finishRoutesOf(track: Track): RouteId[] {
  if (track.arcadeCourse) return ['trunk'];
  return FINISH_ROUTES.filter((id) => track.routes[id]);
}

/**
 * Tightening arcade checkpoint buffers (seconds above clean PAR pace) by stage depth:
 * Stage 1 forgiving warm-up -> Stage 4 genuine nail-biter.
 */
const STAGE_BUFFERS = [13, 9, 6, 3] as const;
const ARCADE_COURSE_BUFFERS = [12, 8, 4] as const;
/** Most spare time (seconds) a checkpoint lets you carry into the next stage, so it can't pile up */
const CARRY_MAX = 8;

/** Exact PAR duration (seconds) of a single stage (`routeId`), derived from the PAR driver trace */
export function stageParDuration(track: Track, routeId: RouteId): number {
  const route = track.routes[routeId];
  const startSeg = routeId === 'trunk' ? START_LINE_SEGMENT : 0;
  const endSeg = route.finishIndex ?? route.segments.length;
  const segCount = Math.max(1, endSeg - startSeg);
  const finish = headingFor(track, routeId, 'left');
  const trace = track.par?.traces[finish];
  if (trace && trace.length > 1) {
    const startProg = track.offset[routeId] + startSeg;
    const endProg = track.offset[routeId] + endSeg;
    const t0 = routeId === 'trunk' ? 0 : parTimeAt(trace, startProg);
    const t1 = parTimeAt(trace, endProg);
    if (Number.isFinite(t0) && Number.isFinite(t1) && t1 > t0 + 1) {
      return t1 - t0;
    }
  }
  return segCount / 138;
}

/** Exact PAR duration (seconds) of stage `stageIdx` (0..N) on a linear Arcade Course */
export function arcadeStageParDuration(track: Track, stageIdx: number): number {
  const meta = track.arcadeCourse;
  const route = track.routes.trunk;
  if (!meta) return stageParDuration(track, 'trunk');
  const startSeg = stageIdx === 0 ? START_LINE_SEGMENT : (meta.checkpoints[stageIdx - 1] ?? START_LINE_SEGMENT);
  const endSeg = meta.checkpoints[stageIdx] ?? route.finishIndex ?? route.segments.length;
  const segCount = Math.max(1, endSeg - startSeg);
  const trace = track.par?.traces.trunk;
  if (trace && trace.length > 1) {
    const t0 = stageIdx === 0 ? 0 : parTimeAt(trace, startSeg);
    const t1 = parTimeAt(trace, endSeg);
    if (Number.isFinite(t0) && Number.isFinite(t1) && t1 > t0 + 1) {
      return t1 - t0;
    }
  }
  return segCount / 138;
}

/** The clock after a checkpoint into `routeId` (or that stage of an Arcade Course) with `left` on it */
export function clockAfterCheckpoint(track: Track, routeId: RouteId, arcadeStageIdx: number, left: number): number {
  return Math.max(left, Math.min(CARRY_MAX, left) + stageTime(track, routeId, arcadeStageIdx));
}

/**
 * Computes the OutRun-style countdown time for `routeId`
 * (or stage `arcadeStageIdx` on a linear Arcade Course).
 */
export function stageTime(track: Track, routeId: RouteId, arcadeStageIdx = 0): number {
  if (track.arcadeCourse) {
    const stagePar = arcadeStageParDuration(track, arcadeStageIdx);
    const idx = Math.min(ARCADE_COURSE_BUFFERS.length - 1, Math.max(0, arcadeStageIdx));
    // Harder 4-5 star courses trim up to 1.5s of slack; Novice/Easy courses get +1.5s breathing room
    const diffAdj = -track.arcadeCourse.difficulty * 1.5;
    const buffer = Math.max(2.0, ARCADE_COURSE_BUFFERS[idx] + diffAdj);
    return Math.max(12, Math.round((stagePar + buffer) * 10) / 10);
  }
  const stagePar = stageParDuration(track, routeId);
  const depth = Math.min(STAGE_BUFFERS.length - 1, Math.max(0, track.depth[routeId] ?? 0));
  const hardTrim = roadDifficulty(routeId) > 0 ? 1.5 : 0;
  const buffer = Math.max(1.5, STAGE_BUFFERS[depth] - hardTrim);
  return Math.max(12, Math.round((stagePar + buffer) * 10) / 10);
}

/** Segments from the start line to the finish you're heading for */
function segmentsToFinish(track: Track, state: GameState): number {
  const finish = headingFor(track, state.routeId, state.forkChoice);
  const route = track.routes[finish];
  return Math.max(1, track.offset[finish] + (route.finishIndex ?? route.segments.length) - START_LINE_SEGMENT);
}

/** 0..1 completion progress toward the finish line the player is currently heading for */
export function courseCompletionRatio(track: Track, state: GameState): number {
  const done = Math.max(0, courseProgress(track, state) - START_LINE_SEGMENT);
  return Math.min(1, done / segmentsToFinish(track, state));
}

/** Kilometres left to that finish line (speeds are read as if 158 segments a second is 320 km/h) */
export function kmToGo(track: Track, state: GameState): number {
  return ((1 - courseCompletionRatio(track, state)) * segmentsToFinish(track, state) * (320 / 3.6 / 158)) / 1000;
}

/** How far round (0..1) each stage but the last ends, on the way to that finish line */
export function stageMarks(track: Track, state: GameState): number[] {
  const ends = track.arcadeCourse ? track.arcadeCourse.checkpoints : [];
  if (!track.arcadeCourse) {
    for (let id = headingFor(track, state.routeId, state.forkChoice); track.parent[id]; id = track.parent[id]!) ends.unshift(track.offset[id]);
  }
  return ends.map((end) => (end - START_LINE_SEGMENT) / segmentsToFinish(track, state));
}
