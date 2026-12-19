import type { CrashState, GameState, Track, TrafficCar } from '../types';
import { MAX_SPEED, PLAYER_Z, SEGMENT_LENGTH } from './constants';
import { CAMPER_MAX_SPEED, onYourRoad, progressOf, trafficCarX, TRUCK_MAX_SPEED } from './traffic';
import { isHyper } from './score';

/**
 * Hitting traffic. Cars are boxes: CAR_HALF_WIDTH across (road half-widths) and CAR_LENGTH
 * long (world units), matching the size the sprites are drawn at.
 *
 * - Fast hits (closing speed of CRASH_SPEED or more) roll the car over: it tumbles through
 *   the air, lands, and you get control back a moment later with a short spell of ghosting
 *   (the car blinks and can't be hit again).
 * - Slower hits bounce you off: from behind you lose speed and glance aside, and the other car
 *   is shoved forward; side-swipes knock you sideways.
 */

/** Half the width of a car, in road half-widths (the sprite's body is about 0.1 wide each side) */
export const CAR_HALF_WIDTH = 0.105;
/** Car length in world units (about 1.4 segments) */
export const CAR_LENGTH = 280;
/**
 * Closing speed at which a hit becomes a rollover (~58 km/h difference). Traffic runs at
 * 70-86% of top speed, so flat out into a slower car rolls you; a faster one is a bounce.
 */
export const CRASH_SPEED = MAX_SPEED * 0.2;
/** Closing speed for a double roll (e.g. boosting into a slow car) */
const BIG_CRASH_SPEED = MAX_SPEED * 0.36;

/** Seconds per roll in the air, plus the hop either side of it */
const ROLL_TIME = 0.42;
const HOP_EXTRA = 0.3;
/** Seconds sliding to a stop after landing before you can drive again */
const LANDED_TIME = 0.75;
/** Ghosting after getting back on the road */
const GHOST_TIME = 1.6;
/** Minimum time between bumps */
const BUMP_COOLDOWN = 0.3;

/** Seconds the car spends in the air for this crash */
export function crashAirTime(crash: CrashState): number {
  return crash.rolls * ROLL_TIME + HOP_EXTRA;
}

function crashDuration(crash: CrashState): number {
  return crashAirTime(crash) + LANDED_TIME;
}

export type Impact = 'crash' | 'bump' | null;

/** Checks the player against every car on their road and reacts to the first contact. */
export function checkTrafficCollisions(state: GameState, track: Track): Impact {
  if (state.phase !== 'racing' || state.crash || state.ghostTimer > 0 || state.bumpCooldown > 0) return null;
  const playerZ = progressOf(track, state.routeId, state.position + PLAYER_Z);

  for (const car of state.traffic) {
    // Only cars on the same road, so both positions are measured across the same road
    if (car.route !== state.routeId || !onYourRoad(state, track, car)) continue;
    const length = car.kind === 'truck' ? CAR_LENGTH * 1.35 : car.kind === 'camper' ? CAR_LENGTH * 1.15 : CAR_LENGTH;
    const halfWidth = car.kind === 'truck' ? CAR_HALF_WIDTH * 1.12 : CAR_HALF_WIDTH;
    const gap = progressOf(track, car.route, car.z) - playerZ; // + = it's in front
    if (Math.abs(gap) >= length) continue;
    const dx = state.playerX - trafficCarX(track, car);
    if (Math.abs(dx) >= CAR_HALF_WIDTH + halfWidth) continue;
    return hit(state, car, gap, dx, length, CAR_HALF_WIDTH + halfWidth);
  }
  return null;
}

/**
 * Checks for a stylish mid-skid near-miss past traffic on the same road.
 * Returns the side (-1 left, +1 right) the passed car was on, or 0 if none.
 */
export function checkDriftNearMiss(state: GameState, track: Track): -1 | 0 | 1 {
  if (
    state.phase !== 'racing' ||
    state.crash ||
    state.ghostTimer > 0 ||
    state.driftDir === 0 ||
    Math.abs(state.driftAngle) < 0.34 ||
    state.speed < MAX_SPEED * 0.45
  ) {
    return 0;
  }
  const playerZ = progressOf(track, state.routeId, state.position + PLAYER_Z);
  for (const car of state.traffic) {
    if (car.nearMissed || car.route !== state.routeId || !onYourRoad(state, track, car)) continue;
    const gap = progressOf(track, car.route, car.z) - playerZ;
    if (gap < -CAR_LENGTH * 0.9 || gap > CAR_LENGTH * 0.75) continue;
    const dx = state.playerX - trafficCarX(track, car);
    const absDx = Math.abs(dx);
    if (absDx >= CAR_HALF_WIDTH * 2 && absDx <= 0.62) {
      car.nearMissed = true;
      return dx > 0 ? -1 : 1;
    }
  }
  return 0;
}

function hit(state: GameState, car: TrafficCar, gap: number, dx: number, carLength: number, touchWidth: number): Impact {
  const away: -1 | 1 = dx > 0 ? 1 : dx < 0 ? -1 : Math.random() < 0.5 ? -1 : 1;
  // How far the boxes overlap along and across the road (0 = just touching, 1 = fully)
  const alongOverlap = 1 - Math.abs(gap) / carLength;
  const acrossOverlap = 1 - Math.abs(dx) / touchWidth;
  const closing = gap > 0 ? state.speed - car.speed : car.speed - state.speed;
  const shoveCap =
    car.kind === 'truck'
      ? MAX_SPEED * (TRUCK_MAX_SPEED + 0.04)
      : car.kind === 'camper'
        ? MAX_SPEED * (CAMPER_MAX_SPEED + 0.06)
        : MAX_SPEED * 0.85;
  state.bumpCooldown = BUMP_COOLDOWN;
  state.driftDir = 0;
  state.driftCharge = 0;

  // Mostly alongside: a side-swipe. Knock the cars apart sideways.
  if (acrossOverlap < alongOverlap * 0.6 || closing <= 0) {
    state.playerX += away * (touchWidth - Math.abs(dx));
    state.lateralVelocity = away * Math.min(3, 1.3 + Math.abs(state.lateralVelocity) * 0.6);
    state.speed *= 0.93;
    state.shake = Math.max(state.shake, 0.35);
    return 'bump';
  }

  // Head-on enough and fast: roll over
  if (closing >= CRASH_SPEED) {
    state.crash = { time: 0, dir: away, rolls: closing >= BIG_CRASH_SPEED ? 2 : 1 };
    state.lateralVelocity = away * 1.6;
    state.boostTimer = 0;
    state.pickupStreak = 0;
    state.shake = 1;
    // A crash costs a boost tier (not in HYPER, which you keep until it drains)
    if (state.boostTier > 0 && !isHyper(state)) {
      state.boostTier -= 1;
      state.groove = 0;
    }
    // The other car is shoved on down the road
    car.speed = Math.min(shoveCap, car.speed + closing * 0.4);
    car.z += (carLength - Math.abs(gap)) * (gap > 0 ? 1 : -1);
    car.z = Math.max(0, car.z);
    return 'crash';
  }

  // Low-speed shunt: bounce back off it and glance aside
  const strength = closing / CRASH_SPEED; // 0..1
  if (gap > 0) {
    state.speed = Math.max(0, car.speed - closing * 0.35);
    car.speed = Math.min(shoveCap, car.speed + closing * 0.3);
    car.z += carLength - gap;
  } else {
    // Hit from behind: you get shoved forward, it brakes
    state.speed = state.speed + closing * 0.4;
    car.speed = Math.max(0, car.speed - closing * 0.4);
  }
  state.lateralVelocity = away * (0.9 + strength * 1.6);
  state.shake = Math.max(state.shake, 0.3 + strength * 0.45);
  return 'bump';
}

/**
 * Advances a crash: the car tumbles and slows, lands, then hands control back. Returns true
 * while the crash is still taking control away from the driver. `forkShift` is how far each
 * road has split from the centre here (0 off the forks).
 */
export function updateCrash(state: GameState, dt: number, forkShift: number): boolean {
  state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);
  state.ghostTimer = Math.max(0, state.ghostTimer - dt);
  state.shake = Math.max(0, state.shake - dt * 2.2);
  const crash = state.crash;
  if (!crash) return false;

  crash.time += dt;
  // Tumbling scrubs off speed fast, sliding on the roof and wheels even faster
  const airborne = crash.time < crashAirTime(crash);
  state.speed *= Math.exp(-(airborne ? 1.6 : 3.2) * dt);
  state.lateralVelocity *= Math.exp(-2.4 * dt);
  state.driftDir = 0;
  state.driftCharge = 0;
  state.driftDepth = 0;
  state.driftChain = 0;
  state.brakeExitArmed = false;
  state.steerAmount = 0;

  if (crash.time >= crashDuration(crash)) {
    // Back on the road, pointing straight, briefly untouchable
    state.crash = null;
    state.ghostTimer = GHOST_TIME;
    state.lateralVelocity = 0;
    // Put the car back on the road (on a fork, on whichever side road it's nearest)
    const centre = forkShift > 0 ? Math.sign(state.playerX) * forkShift : 0;
    state.playerX = centre + Math.max(-0.85, Math.min(0.85, state.playerX - centre));
    state.visualYaw = 0;
    state.visualYawVel = 0;
    return false;
  }
  return true;
}

/** Furthest ahead the autopilot looks for cars to steer around (world units) */
export const AVOID_AHEAD = 90 * SEGMENT_LENGTH;
