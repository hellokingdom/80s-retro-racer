import type { ForkChoice, GameState, RouteId, Track } from '../types';
import { SEGMENT_LENGTH } from './constants';
import { FINISH_ROUTES, nextRouteId } from './route';

/**
 * PAR: the time a very good run takes to the finish.
 *
 * Before a race, a "par driver" (the autopilot, with no traffic and nothing drawn) drives
 * every path to every finish using the game's own physics. On a song's course each finish
 * line is then put where the par driver is when the song ends, so par is the song: a run
 * as good as the par driver crosses the line on the last note. On the hand-made course the
 * finish lines stay put and par is how long the par driver took.
 *
 * The par driver's progress is kept as it goes, so the HUD can show how far ahead or
 * behind you are, and the results card scores the run against par.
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

/** Within these shares over par: gold is par or better */
export const SILVER_WITHIN = 0.05;
export const BRONZE_WITHIN = 0.15;
/** Points for each second under par, times the score multiplier */
export const PAR_BONUS_PER_SECOND = 1000;

export interface ParResult {
  par: number;
  /** Your time minus par: negative is under par */
  delta: number;
  medal: Medal | null;
  bonus: number;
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

/** Par for the finish you're heading for (or have crossed) */
export function parFor(track: Track, state: GameState): number | null {
  const par = track.par;
  if (!par) return null;
  return par.seconds[headingFor(track, state.routeId, state.forkChoice)] ?? null;
}

/**
 * How far behind the par driver you are right now, in seconds (negative = ahead): your
 * race time minus when the par driver was where you are.
 */
export function parDelta(track: Track, state: GameState): number | null {
  const trace = track.par?.traces[headingFor(track, state.routeId, state.forkChoice)];
  if (!trace) return null;
  const parTime = parTimeAt(trace, courseProgress(track, state));
  return Number.isFinite(parTime) ? state.raceTime - parTime : null;
}

export function medalFor(time: number, par: number): Medal | null {
  if (time <= par) return 'gold';
  if (time <= par * (1 + SILVER_WITHIN)) return 'silver';
  if (time <= par * (1 + BRONZE_WITHIN)) return 'bronze';
  return null;
}

/** Scores a finished run against par: medal and the bonus for time under par */
export function parResult(time: number, par: number, multiplier: number): ParResult {
  const delta = time - par;
  const bonus = delta < 0 ? Math.round((-delta * PAR_BONUS_PER_SECOND * multiplier) / 10) * 10 : 0;
  return { par, delta, medal: medalFor(time, par), bonus };
}

/** "+1.24" / "-0.80", seconds against par */
export function formatParDelta(delta: number): string {
  const sign = delta < 0 ? '-' : '+';
  return `${sign}${Math.abs(delta).toFixed(2)}`;
}

/** Every finish route on the track (for the par driver) */
export function finishRoutesOf(track: Track): RouteId[] {
  return FINISH_ROUTES.filter((id) => track.routes[id]);
}
