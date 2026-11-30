import type { GameState, Track } from '../types';
import { DRAW_DISTANCE, MAX_SPEED, PLAYER_Z, SCREEN_HEIGHT, SCREEN_WIDTH, SEGMENT_LENGTH } from './constants';
import { progressOf } from './traffic';
import { scorePerfectBeat } from './score';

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

/** Crossing within this many seconds of the stripe's beat is PERFECT */
export const PERFECT_WINDOW = 0.09;
/** How long the car's bump over a stripe lasts, and the PERFECT pop-up */
export const STRIPE_BUMP_TIME = 0.45;
export const PERFECT_SHOW_TIME = 0.8;

/**
 * Lays stripes for the beats coming up, reacts to the car driving over them (sparks, a
 * bump, PERFECT if it's on the beat) and drops the ones behind the camera.
 */
export function updateRoadBeats(state: GameState, track: Track, dt: number): void {
  const camera = progressOf(track, state.routeId, state.position);
  const stripes = state.roadBeats;
  state.stripeBumpAge += dt;
  state.perfectAge += dt;
  const car = camera + PLAYER_Z;
  for (const stripe of stripes) {
    if (stripe.crossedAge >= 0) stripe.crossedAge += dt;
    else if (stripe.at <= car) {
      stripe.crossedAge = 0;
      crossStripe(state, stripe.beat);
    }
  }
  while (stripes.length > 0 && stripes[0].at < camera) stripes.shift();

  // Only while super mode is on and there's a steady beat to plan by
  if (!(state.superTimer > 0 && state.beatSynced && state.beatPeriod > 0)) return;
  // The beat count jumped back (new song or the clock re-synced): start the count again
  if (state.beatIndex < state.roadBeatLast - 16) state.roadBeatLast = state.beatIndex;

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
    stripes.push({ at, beat: k, crossedAge: -1 });
    state.roadBeatLast = k;
  }
}

/** Clears the road (back on the grid) */
export function resetRoadBeats(state: GameState): void {
  state.roadBeats.length = 0;
  state.roadBeatLast = -Infinity;
  state.stripeBumpAge = Infinity;
  state.perfectAge = Infinity;
  state.perfectStreak = 0;
}

/** Beat colour, matching the stripes: pink and cyan in turn */
export const stripeColour = (beat: number): string => (beat % 2 === 0 ? '#ff2a85' : '#2cf6ff');

/** The car just drove over the stripe for `beat` */
function crossStripe(state: GameState, beat: number): void {
  if (state.crash) return;
  const downbeat = ((beat % 4) + 4) % 4 === 0;

  // The car bumps over it; bar downbeats also nudge the screen
  state.stripeBumpAge = 0;
  state.stripeBumpSize = downbeat ? 1 : 0.6;
  if (downbeat) state.shake = Math.max(state.shake, 0.16);

  // Sparks thrown out to both sides from under the car, in the stripe's colour
  const colour = stripeColour(beat);
  const count = downbeat ? 30 : 20;
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const speed = 260 + Math.random() * 380;
    state.particles.push({
      x: SCREEN_WIDTH / 2 + side * (60 + Math.random() * 160),
      y: SCREEN_HEIGHT - 26 - Math.random() * 18,
      vx: side * speed,
      vy: -(80 + Math.random() * 260),
      size: 3 + Math.random() * 4,
      life: 0,
      maxLife: 0.3 + Math.random() * 0.3,
      kind: 'spark',
      color: Math.random() < 0.7 ? colour : '#ffffff',
    });
  }

  // On the beat? Compare now with when this stripe's beat lands
  const offBy = state.beatPeriod > 0 ? Math.abs(state.beatIndex + state.beatPhase - beat) * state.beatPeriod : Infinity;
  if (state.beatSynced && offBy <= PERFECT_WINDOW) {
    state.perfectStreak += 1;
    state.perfectPoints = scorePerfectBeat(state);
    state.perfectAge = 0;
  } else {
    state.perfectStreak = 0;
  }
}
