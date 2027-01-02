import type { GameState } from '../types';
import { BEAT_GOOD_WINDOW, BEAT_PERFECT_WINDOW, BOOST_TOP } from './constants';

/**
 * Boosting on the beat. Letting go of a charged drift fires a boost, and how close that was
 * to a beat (a stripe reaching the car) sets its top speed: PERFECT, GOOD or off the beat.
 */
export type BeatRating = 'perfect' | 'good' | 'off';

/** Longest a boost can be built up to (seconds), however many near misses extend it */
export const BOOST_TIME_CAP = 2.5;

/** Seconds from the nearest beat, `ago` seconds back: negative = early, positive = late. Null with no beat. */
export function beatOffset(state: GameState, ago = 0): number | null {
  if (!state.beatSynced || state.beatPeriod <= 0) return null;
  const beats = state.beatIndex + state.beatPhase - ago / state.beatPeriod;
  return (beats - Math.round(beats)) * state.beatPeriod;
}

/** `widen` is how much wider than usual the timing is */
export function rateBeat(offset: number | null, widen = 1): BeatRating {
  if (offset === null) return 'off';
  const off = Math.abs(offset) / widen;
  return off <= BEAT_PERFECT_WINDOW ? 'perfect' : off <= BEAT_GOOD_WINDOW ? 'good' : 'off';
}

/**
 * Fires a boost of `seconds` up to `top` (x MAX_SPEED). One already running is never made
 * worse: the same or a higher top keeps whichever time is longer, and a lower top only takes
 * over if it is worth more than what's left.
 */
export function startBoost(state: GameState, seconds: number, top: number): void {
  const left = state.boostTimer;
  if (left > 0 && top < state.boostTop && (top - 1) * seconds <= (state.boostTop - 1) * left) return;
  state.boostTimer = Math.min(BOOST_TIME_CAP, top >= state.boostTop ? Math.max(left, seconds) : seconds);
  state.boostTop = top;
  state.boostDuration = state.boostTimer;
}

/** Adds time to the running boost at its own top speed, or starts a small one. */
export function extendBoost(state: GameState, seconds: number): void {
  if (state.boostTimer <= 0) {
    startBoost(state, seconds, BOOST_TOP.off);
    return;
  }
  state.boostTimer = Math.min(BOOST_TIME_CAP, state.boostTimer + seconds);
  state.boostDuration = Math.max(state.boostDuration, state.boostTimer);
}
