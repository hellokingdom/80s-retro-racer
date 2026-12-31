import type { GameState, Track } from '../types';
import { DRAW_DISTANCE, MAX_SPEED, PLAYER_Z, SEGMENT_LENGTH } from './constants';
import { progressOf } from './traffic';

/**
 * Beat stripes painted on the road, one per upcoming beat, showing when to let go of a drift
 * (see boost.ts). Each is kept where the car will be when its beat lands, so whatever you do
 * with your speed, a stripe reaches the car exactly on its beat. Once crossed it stays put on
 * the road and drops behind.
 */

/** Stripes are placed up to this far ahead (world units), just inside the draw distance */
export const ROAD_BEAT_AHEAD = (DRAW_DISTANCE - 15) * SEGMENT_LENGTH;
/** Spacing is never planned for less than this speed, so stripes don't bunch up when slow */
const MIN_PACE = MAX_SPEED * 0.5;
/** How quickly the spacing follows your speed (per second); arrival is on the beat regardless */
const PACE_EASE = 4;
/** Most stripes on the road at once */
const MAX_STRIPES = 24;
/** How long the car's bump over a stripe lasts */
export const STRIPE_BUMP_TIME = 0.45;

/** Moves the stripes with the beat, and bumps the car as it crosses each one. */
export function updateRoadBeats(state: GameState, track: Track, dt: number): void {
  const camera = progressOf(track, state.routeId, state.position);
  const car = camera + PLAYER_Z;
  state.stripeBumpAge += dt;
  const synced = state.phase === 'racing' && state.beatSynced && state.beatPeriod > 0;
  const now = state.beatIndex + state.beatPhase;

  const crossed: GameState['roadBeats'] = [];
  for (const stripe of state.roadBeats) {
    if (stripe.crossedAge >= 0) stripe.crossedAge += dt;
    // (A beat further back than that means the clock jumped, so nothing was really crossed)
    else if (synced && stripe.beat <= now && now - stripe.beat < 1) {
      stripe.crossedAge = 0;
      stripe.at = car;
      state.roadBeatLast = stripe.beat;
      crossStripe(state, stripe.beat);
    } else continue;
    if (stripe.at >= camera) crossed.push(stripe);
  }
  state.roadBeats = crossed;
  if (!synced) return;

  const pace = Math.max(state.speed, MIN_PACE);
  state.roadBeatPace += (pace - state.roadBeatPace) * Math.min(1, dt * PACE_EASE);
  // The beat count jumped back (new song, or the clock re-synced): start the count again
  if (now < state.roadBeatLast - 1) state.roadBeatLast = -Infinity;

  // Skipping the last one crossed, in case a small clock correction puts it just ahead again
  for (let beat = Math.max(Math.floor(now), state.roadBeatLast) + 1; state.roadBeats.length < MAX_STRIPES; beat++) {
    const at = car + state.roadBeatPace * (beat - now) * state.beatPeriod;
    if (at - camera > ROAD_BEAT_AHEAD) break;
    state.roadBeats.push({ at, beat, crossedAge: -1 });
  }
}

/** Clears the road (back on the grid) */
export function resetRoadBeats(state: GameState): void {
  state.roadBeats = [];
  state.roadBeatLast = -Infinity;
  state.roadBeatPace = MIN_PACE;
  state.stripeBumpAge = Infinity;
}

/** The car just drove over the stripe for `beat`: a bump, gentler before SUPER mode */
function crossStripe(state: GameState, beat: number): void {
  if (state.crash) return;
  const downbeat = ((beat % 4) + 4) % 4 === 0;
  state.stripeBumpAge = 0;
  state.stripeBumpSize = (downbeat ? 1 : 0.6) * (0.35 + 0.65 * state.superTimer);
}
