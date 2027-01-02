import type { GameState, Track } from '../types';
import { SEGMENT_LENGTH } from './constants';

/**
 * Crossing the line in slow motion: the camera follows the car through, under the gantry, and
 * glides to a stop just past the line. Then the car takes off down the road without it, and the
 * results slide over.
 */

/** The race is done with: over the line, or rolled to a stop out of time */
export const raceOver = (state: GameState): boolean => state.phase === 'finished' || (state.phase === 'timeout' && state.timeoutStopped);

/** When the results slide over (seconds after the line, or after stopping) */
export const RESULTS_AT = 2.5;
/** When the car takes off (seconds after the line), the camera having just stopped */
export const LAUNCH_AT = 1.15;
/** Everything on them has landed this long after that */
export const RESULTS_IN = 2.9;
/** How long their contents take to clear before the shutters open on whatever's next */
export const RESULTS_OUT = 0.24;
/** When each part of the results lands (seconds after RESULTS_AT), for the drawing and its sounds */
export const RESULT_CUES = { shut: 0.3, time: 0.55, timeDone: 1.15, splits: 1.15, split: 0.16, stats: 1.85, stat: 0.07, medal: 2.45 } as const;
/** The camera stops this far past the line, and takes this long a run to do it (world units) */
export const STOP_PAST = 500;
const BRAKE_OVER = 950;

/**
 * How much further behind the car than usual the camera is. It only depends on where the car is,
 * so the race itself (and its clock) knows nothing about it.
 */
export function cameraBehind(track: Track, state: GameState): number {
  const line = track.routes[state.routeId].finishIndex;
  if (line === undefined || (state.phase !== 'racing' && state.phase !== 'finished' && state.phase !== 'timeout')) return 0;
  const run = state.position - (line * SEGMENT_LENGTH + STOP_PAST - BRAKE_OVER);
  if (run <= 0) return 0;
  return run < BRAKE_OVER * 2 ? run ** 2 / (BRAKE_OVER * 4) : run - BRAKE_OVER;
}

/** How fast time passes `age` seconds after the line: slow motion while the camera stops, full speed as the car takes off */
export function finishPace(age: number): number {
  if (age > RESULTS_AT + 0.6) return 0.05; // (nobody's watching)
  const ease = (from: number, over: number): number => {
    const t = Math.min(1, Math.max(0, (age - from) / over));
    return t * t * (3 - 2 * t);
  };
  return 0.05 + 0.04 * ease(0.3, 0.5) + 0.91 * ease(LAUNCH_AT, 0.75);
}
