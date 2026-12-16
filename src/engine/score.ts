import type { CollectibleKind, GameState } from '../types';

/**
 * Scoring: collect music pickups on the road to fill the groove meter. A full meter takes
 * you up a boost tier, and each tier multiplies your points:
 *
 *   tier 0  GROOVE  x1   100 groove to SUPER (missed pickups don't cost anything)
 *   tier 1  SUPER   x2   50 more to ULTRA (each missed pickup costs groove; empty = back a tier)
 *   tier 2  ULTRA   x3   50 more to HYPER (same)
 *   tier 3  HYPER   x5   stays on for the rest of the run
 */
export const TIERS = [
  { name: 'GROOVE', multiplier: 1, needs: 100 },
  { name: 'SUPER', multiplier: 2, needs: 50 },
  { name: 'ULTRA', multiplier: 3, needs: 50 },
  { name: 'HYPER', multiplier: 5, needs: 0 },
] as const;
export const HYPER_TIER = TIERS.length - 1;

/** Groove each pickup is worth */
export const PICKUP_GROOVE: Record<CollectibleKind, number> = { note: 3, doubleNote: 6, vinyl: 15 };
/** Points per groove, before the tier multiplier */
export const POINTS_PER_GROOVE = 10;
/** In SUPER and ULTRA: groove lost for each pickup you drive past without collecting */
export const GROOVE_MISS_COST = 2;
/** After dropping back a tier, the meter sits at this share of that tier's bar */
export const GROOVE_AFTER_DROP = 0.5;
/** The meter flashes for this long after a missed pickup costs groove */
const MISS_FLASH = 0.6;

/** True once this run has reached HYPER mode (it stays on until the next run) */
export function isHyper(state: GameState): boolean {
  return state.boostTier >= HYPER_TIER;
}

export function tierMultiplier(state: GameState): number {
  return TIERS[Math.min(state.boostTier, HYPER_TIER)].multiplier;
}

/** Groove needed to fill the current tier's meter */
export function grooveNeeded(state: GameState): number {
  return TIERS[Math.min(state.boostTier, HYPER_TIER)].needs;
}

/** True just after a missed pickup cost groove (the meter flashes) */
export function isDraining(state: GameState): boolean {
  return state.boostTier > 0 && !isHyper(state) && state.grooveIdle < MISS_FLASH;
}

/** Scores one pickup and fills the groove meter, moving up a tier when it's full. */
export function collectPickup(state: GameState, kind: CollectibleKind): void {
  const groove = PICKUP_GROOVE[kind];
  const points = groove * POINTS_PER_GROOVE * tierMultiplier(state);
  state.score += points;
  state.lastPickupPoints = points;
  state.lastPickupAge = 0;
  state.lastPickupKind = kind;
  state.pickupCount += 1;
  state.pickupStreak += 1;
  addGroove(state, groove);
}

/** Groove for crossing a beat stripe right on the beat */
export const PERFECT_GROOVE = 4;

/** Scores crossing a beat stripe on the beat; returns the points it was worth. */
export function scorePerfectBeat(state: GameState): number {
  const points = PERFECT_GROOVE * POINTS_PER_GROOVE * tierMultiplier(state);
  state.score += points;
  addGroove(state, PERFECT_GROOVE);
  return points;
}

/** Scores releasing a drift at a mini-turbo level (1..3): groove and points, with the "+N" pop-up. */
export function scoreDrift(state: GameState, groove: number): void {
  const points = groove * POINTS_PER_GROOVE * tierMultiplier(state);
  state.score += points;
  state.lastPickupPoints = points;
  state.lastPickupAge = 0;
  addGroove(state, groove);
}

/** Fills the groove meter, moving up a tier when it's full (HYPER doesn't need groove). */
function addGroove(state: GameState, groove: number): void {
  if (isHyper(state)) return;
  state.groove += groove;
  if (state.groove >= grooveNeeded(state)) {
    state.groove -= grooveNeeded(state);
    state.boostTier += 1;
    state.superAge = 0;
    if (isHyper(state)) state.groove = 0;
  }
}

/** A pickup driven past without collecting it: breaks note streak, and in SUPER/ULTRA costs groove. */
export function missPickup(state: GameState): void {
  state.pickupStreak = 0;
  if (state.boostTier === 0 || isHyper(state)) return;
  state.groove -= GROOVE_MISS_COST;
  state.grooveIdle = 0;
  if (state.groove < 0) {
    state.boostTier -= 1;
    state.groove = Math.round(grooveNeeded(state) * GROOVE_AFTER_DROP);
  }
}

/** Fades the boost visuals in and out with the tier. */
export function updateScore(state: GameState, dt: number): void {
  state.superAge += dt;
  state.lastPickupAge += dt;
  state.grooveIdle += dt;
  // Boost visuals: on while in a tier, fading out over a second after dropping out
  state.superTimer =
    state.boostTier > 0 ? Math.min(1, state.superTimer + dt * 3) : Math.max(0, state.superTimer - dt);
}

export function resetScore(state: GameState): void {
  state.score = 0;
  state.boostTier = 0;
  state.groove = 0;
  state.grooveIdle = 99;
  state.collected.clear();
  state.pickupCount = 0;
  state.pickupStreak = 0;
  state.pickupCheckedTo = 0;
  state.superTimer = 0;
  state.superAge = 99;
  state.lastPickupAge = 99;
  state.lastPickupPoints = 0;
  state.lightStreaks.length = 0;
}
