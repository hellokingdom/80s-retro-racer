import type { GameState, Track } from '../types';
import { DRAW_DISTANCE, MAX_SPEED, PLAYER_Z, SEGMENT_LENGTH } from './constants';
import { progressOf } from './traffic';

/**
 * Beat stripes painted on the road in super mode. Each upcoming beat gets a stripe at a fixed
 * spot on the track: where the car will be when that beat lands, at its current speed. Once
 * placed a stripe never moves, so you drive over the beats rather than having them come at
 * you, and at a steady speed you cross one on every beat.
 */

/** Stripes are placed this far ahead (world units), just inside the draw distance */
export const ROAD_BEAT_AHEAD = (DRAW_DISTANCE - 15) * SEGMENT_LENGTH;
/** Spacing is never planned for less than this speed, so stripes don't bunch up when slow */
const MIN_PACE = MAX_SPEED * 0.5;
/** Most stripes on the road at once */
const MAX_STRIPES = 24;

/** Lays stripes for the beats coming up and drops the ones behind the camera. */
export function updateRoadBeats(state: GameState, track: Track): void {
  const camera = progressOf(track, state.routeId, state.position);
  const stripes = state.roadBeats;
  while (stripes.length > 0 && stripes[0].at < camera) stripes.shift();

  // Only while super mode is on and there's a steady beat to plan by
  if (!(state.superTimer > 0 && state.beatSynced && state.beatPeriod > 0)) return;
  // The beat count jumped back (new song or the clock re-synced): start the count again
  if (state.beatIndex < state.roadBeatLast - 16) state.roadBeatLast = state.beatIndex;

  const car = camera + PLAYER_Z;
  const pace = Math.max(state.speed, MIN_PACE);
  for (let k = Math.max(state.beatIndex + 1, state.roadBeatLast + 1); stripes.length < MAX_STRIPES; k++) {
    const t = (k - state.beatIndex - state.beatPhase) * state.beatPeriod;
    const at = car + pace * t;
    if (at - camera > ROAD_BEAT_AHEAD) break;
    // Never closer than half a beat's travel to the last one (after a speed change)
    const last = stripes[stripes.length - 1];
    if (last && at < last.at + pace * state.beatPeriod * 0.5) {
      state.roadBeatLast = k;
      continue;
    }
    stripes.push({ at, beat: k });
    state.roadBeatLast = k;
  }
}

/** Clears the road (back on the grid) */
export function resetRoadBeats(state: GameState): void {
  state.roadBeats.length = 0;
  state.roadBeatLast = -Infinity;
}
