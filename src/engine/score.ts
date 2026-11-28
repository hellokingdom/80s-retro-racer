import type { GameState } from '../types';

/** Points for each car you pass */
export const PASS_POINTS = 100;
/** Pass this many cars in a row to enter super points mode */
export const SUPER_PASSES = 5;
/** ...with no more than this many seconds between passes */
export const STREAK_WINDOW = 6;
/** Super mode multiplies pass points by this */
export const SUPER_MULTIPLIER = 3;
/** Super mode lasts this long; then you need a fresh streak to get it back */
export const SUPER_DURATION = 8;
/** From this many super modes in one run, super mode becomes HYPER mode (more visuals) */
export const HYPER_AFTER = 3;
/** HYPER mode lasts this long (3x a normal super mode) */
export const HYPER_DURATION = 24;

/** True while super mode is on and it's at least the HYPER_AFTER-th one this run */
export function isHyper(state: GameState): boolean {
  return state.superTimer > 0 && state.superCount >= HYPER_AFTER;
}

/** Scores overtakes and starts super mode after a streak. */
export function registerPasses(state: GameState, passes: number): void {
  for (let i = 0; i < passes; i++) {
    const superOn = state.superTimer > 0;
    const points = PASS_POINTS * (superOn ? SUPER_MULTIPLIER : 1);
    state.score += points;
    state.lastPassPoints = points;
    state.lastPassAge = 0;

    if (superOn) continue;
    state.passStreak += 1;
    state.streakTimer = STREAK_WINDOW;
    if (state.passStreak >= SUPER_PASSES) {
      state.superCount += 1;
      state.superTimer = state.superCount >= HYPER_AFTER ? HYPER_DURATION : SUPER_DURATION;
      state.superAge = 0;
      state.passStreak = 0;
    }
  }
}

/** Counts down the streak window and super mode. */
export function updateScore(state: GameState, dt: number): void {
  state.superAge += dt;
  state.lastPassAge += dt;
  if (state.superTimer > 0) {
    state.superTimer = Math.max(0, state.superTimer - dt);
  } else if (state.passStreak > 0) {
    state.streakTimer -= dt;
    if (state.streakTimer <= 0) state.passStreak = 0;
  }
}

export function resetScore(state: GameState): void {
  state.score = 0;
  state.passStreak = 0;
  state.streakTimer = 0;
  state.superTimer = 0;
  state.superCount = 0;
  state.superAge = 99;
  state.lastPassAge = 99;
  state.lastPassPoints = 0;
  state.lightStreaks.length = 0;
}
