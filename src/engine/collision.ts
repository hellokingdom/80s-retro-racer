import type { CrashState, GameState, Track, TrafficCar } from '../types';
import { MAX_SPEED, PLAYER_Z, SEGMENT_LENGTH } from './constants';
import {
  onYourRoad,
  progressOf,
  trafficCarX,
} from './traffic';
import { isHyper } from './score';

/**
 * Hitting traffic. Cars are boxes: CAR_HALF_WIDTH across (road half-widths) and CAR_LENGTH
 * long (world units), matching the size the sprites are drawn at.
 *
 * - Fast hits (closing speed of CRASH_SPEED or more) roll the car over: it tumbles through
 *   the air, lands, and you get control back a moment later with a short spell of ghosting
 *   (the car blinks and can't be hit again).
 * - Clipping a car's corner (under SWIPE_OVERLAP) is always a side-swipe, whatever the speed.
 * - Slower hits bounce you off: from behind you lose speed and glance aside, and the other car
 *   is shoved forward; side-swipes knock you sideways.
 */

/** Half the width of a car, in road half-widths (the sprite's body is about 0.1 wide each side) */
export const CAR_HALF_WIDTH = 0.105;
/** Car length in world units (about 1.4 segments) */
export const CAR_LENGTH = 280;
/**
 * Closing speed at which a hit becomes a rollover (~51 km/h difference). Traffic runs at
 * 80-93% of top speed, so flat out into a slower car rolls you; a faster one is a bounce.
 */
export const CRASH_SPEED = MAX_SPEED * 0.16;
/** Hits overlapping less than this share of the cars' widths are always a side-swipe, never a crash */
const SWIPE_OVERLAP = 0.35;
/** Closest-approach distance (centre to centre, road half-widths) that counts as a near miss */
const NEAR_MISS_REACH = 0.35;
/** Closing speed for a double roll / OutRun forward flip (e.g. boosting or hitting a truck) */
const BIG_CRASH_SPEED = MAX_SPEED * 0.29;

/** Seconds per 3D barrel-roll / forward-flip turn in the air, plus launch/landing arc time */
const ROLL_TIME = 0.34;
const HOP_EXTRA = 0.14;
/** Secondary suspension rebound hop right after touchdown onto the wheels */
const BOUNCE_TIME = 0.18;
/** Seconds sliding and settling on all four wheels after the rebound before control returns */
const LANDED_TIME = 0.34;
/** Ghosting after getting back on the road */
const GHOST_TIME = 1.6;
/** Minimum time between bumps */
const BUMP_COOLDOWN = 0.3;

/** Seconds the car spends in the primary airborne 3D flip before initial wheel touchdown */
export function crashAirTime(crash: CrashState): number {
  return crash.rolls * ROLL_TIME + HOP_EXTRA;
}

/**
 * Full 3D crash kinematics at `crash.time`:
 * - `air`: parabolic ballistic launch + forward depth throw into 3D perspective + lateral arc + 360°×rolls 3D spin
 * - `bounce`: crisp suspension compression on initial wheel touchdown followed by a low rebound hop
 * - `landed`: four wheels planted on the tarmac with damped suspension roll/squat settle
 */
export interface CrashPose3D {
  phase: 'air' | 'bounce' | 'landed';
  /** 0..1 progress through the airborne flip (1 once landed) */
  airProgress: number;
  /** 3D height above the tarmac (world units, 0 = wheels on road) */
  worldY: number;
  /** 3D forward throw ahead of chase-cam distance (world units, drives true pinhole perspective shrink) */
  worldZ: number;
  /** 3D lateral arc across the road in screen-space reference pixels (scaled by depth) */
  screenDx: number;
  /** Normalized 3D barrel-roll / forward-flip turns completed (0 .. rolls) during airborne phase */
  spinTurns: number;
  /** Subtle residual 2D roll angle (radians) for landing suspension wobble */
  residualRoll: number;
  /** Suspension squash/stretch multipliers on impact & rebound */
  squashX: number;
  squashY: number;
}

export function computeCrashPose(crash: CrashState): CrashPose3D {
  const air = crashAirTime(crash);
  const t = crash.time;
  const isForwardFlip = crash.mode === 'flip';
  const peakDx = crash.dir * (isForwardFlip ? 24 + 8 * crash.rolls : 46 + 16 * crash.rolls);
  // Modest forward depth throw so the car stays readable in 3D without yo-yo zooming at the camera:
  // it vaults forward mid-air, lands still ahead of the camera, and the chase cam catches up on settle.
  const peakZ = isForwardFlip ? 175 + 40 * crash.rolls : 155 + 35 * crash.rolls;
  const landZ = peakZ * 0.55;

  if (t < air) {
    const u = Math.max(0, Math.min(1, t / air));
    // True parabolic ballistic arc under gravity (generous headroom inside the 540px viewport)
    const peakY = isForwardFlip ? 260 + 95 * crash.rolls : 240 + 110 * crash.rolls;
    const worldY = peakY * 4 * u * (1 - u);
    // Smooth depth arc: launches from 0 -> peaks at peakZ -> lands at landZ (no aggressive zoom-in!)
    const arc = Math.sin(Math.PI * u);
    const smoothU = u * u * (3 - 2 * u);
    const worldZ = landZ * smoothU + (peakZ - landZ * 0.5) * arc;
    // Smooth lateral slide arc in the knockback direction
    const easeOut = 1 - Math.pow(1 - u, 1.7);
    const screenDx = peakDx * easeOut;
    // Nearly constant airborne angular momentum (real free-fall physics) with gentle settling onto wheels
    const spinEase = 1 - Math.pow(1 - u, 1.14);
    const spinTurns = crash.rolls * spinEase;
    return {
      phase: 'air',
      airProgress: u,
      worldY,
      worldZ,
      screenDx,
      spinTurns,
      residualRoll: 0,
      squashX: 1,
      squashY: 1,
    };
  }

  const afterAir = t - air;
  const totalGround = BOUNCE_TIME + LANDED_TIME;
  const groundU = Math.min(1, afterAir / totalGround);
  // Chase camera smoothly closes the remaining forward distance while the car bounces & settles
  const settleWorldZ = landZ * (1 - groundU * groundU * (3 - 2 * groundU));

  if (afterAir < BOUNCE_TIME) {
    const b = afterAir / BOUNCE_TIME;
    // Smoothly begin drifting back toward road centre across the bounce phase (C0/C1 continuous with peakDx)
    const bounceDx = peakDx * (1 - 0.35 * (b * b * (3 - 2 * b)));
    // Brief heavy shock-absorber compression right on touchdown, then a low rebound hop
    if (b < 0.22) {
      const sq = Math.sin((b / 0.22) * Math.PI);
      return {
        phase: 'bounce',
        airProgress: 1,
        worldY: 0,
        worldZ: settleWorldZ,
        screenDx: bounceDx,
        spinTurns: crash.rolls,
        residualRoll: crash.dir * (isForwardFlip ? 0.06 : 0.12) * sq,
        squashX: 1 + (isForwardFlip ? 0.11 : 0.08) * sq,
        squashY: 1 - (isForwardFlip ? 0.18 : 0.14) * sq,
      };
    }
    const hopU = (b - 0.22) / 0.78;
    const worldY = (isForwardFlip ? 62 + 12 * crash.rolls : 48 + 10 * crash.rolls) * 4 * hopU * (1 - hopU);
    return {
      phase: 'bounce',
      airProgress: 1,
      worldY,
      worldZ: settleWorldZ,
      screenDx: bounceDx,
      spinTurns: crash.rolls,
      residualRoll: -crash.dir * (isForwardFlip ? 0.045 : 0.1) * Math.sin(Math.PI * hopU),
      squashX: 1 - 0.02 * Math.sin(Math.PI * hopU),
      squashY: 1 + 0.035 * Math.sin(Math.PI * hopU),
    };
  }

  // Wheels planted on asphalt: damped chassis suspension wobble & slide back to centre
  const settled = afterAir - BOUNCE_TIME;
  const settleU = Math.min(1, settled / LANDED_TIME);
  const decay = Math.exp(-settled * 5.2);
  const impactSq = Math.exp(-settled * 14);
  return {
    phase: 'landed',
    airProgress: 1,
    worldY: 0,
    worldZ: settleWorldZ,
    screenDx: peakDx * 0.65 * (1 - settleU * settleU * (3 - 2 * settleU)),
    spinTurns: crash.rolls,
    residualRoll: crash.dir * Math.sin(settled * 20) * (isForwardFlip ? 0.05 : 0.09) * decay,
    squashX: 1 + (isForwardFlip ? 0.07 : 0.05) * impactSq,
    squashY: 1 - (isForwardFlip ? 0.11 : 0.085) * impactSq,
  };
}

function crashDuration(crash: CrashState): number {
  return crashAirTime(crash) + BOUNCE_TIME + LANDED_TIME;
}

export type Impact = 'crash' | 'bump' | null;

/** Length (world units) and half width (road half-widths) of a car's box, by vehicle */
function carBox(car: TrafficCar): { length: number; halfWidth: number } {
  const length =
    car.kind === 'truck'
      ? CAR_LENGTH * 1.35
      : car.kind === 'camper'
        ? CAR_LENGTH * 1.15
        : car.kind === 'surfWagon'
          ? CAR_LENGTH * 1.12
          : car.kind === 'police'
            ? CAR_LENGTH * 1.06
            : car.kind === 'superbike'
              ? CAR_LENGTH * 0.86
              : CAR_LENGTH;
  const halfWidth =
    car.kind === 'truck'
      ? CAR_HALF_WIDTH * 1.12
      : car.kind === 'superbike'
        ? CAR_HALF_WIDTH * 0.58
        : car.kind === 'surfWagon'
          ? CAR_HALF_WIDTH * 1.03
          : car.kind === 'police'
            ? CAR_HALF_WIDTH * 1.02
            : CAR_HALF_WIDTH;
  return { length, halfWidth };
}

/** Half width of the crash barrels at a fork, plus half a car (road half-widths) */
export const DIVIDER_HALF_WIDTH = 0.2 + CAR_HALF_WIDTH;

/** Reaching a fork's divider: crashes if you're about to hit it. Returns whether you did. */
export function hitDivider(state: GameState): boolean {
  if (state.phase !== 'racing' || state.crash || state.ghostTimer > 0) return false;
  if (Math.abs(state.playerX) >= DIVIDER_HALF_WIDTH || state.speed < CRASH_SPEED) return false;
  startCrash(state, state.playerX < 0 ? -1 : 1, state.speed >= BIG_CRASH_SPEED);
  return true;
}

/** Sends the car rolling (or flipping, on a big hit) towards `dir`, with everything a crash costs */
function startCrash(state: GameState, dir: -1 | 1, big: boolean): void {
  state.driftDir = 0;
  state.driftCharge = 0;
  state.crash = { time: 0, dir, rolls: big ? 2 : 1, mode: big ? 'flip' : 'roll' };
  state.lateralVelocity = dir * 1.6;
  state.boostTimer = 0;
  state.pickupStreak = 0;
  state.weaveChain = 0;
  state.shake = 1;
  // A crash costs a boost tier (not in HYPER, which you keep until it drains)
  if (state.boostTier > 0 && !isHyper(state)) {
    state.boostTier -= 1;
    state.groove = 0;
  }
}

/** Checks the player against every car on their road and reacts to the first contact. */
export function checkTrafficCollisions(state: GameState, track: Track): Impact {
  if (state.phase !== 'racing' || state.crash || state.ghostTimer > 0 || state.bumpCooldown > 0) return null;
  const playerZ = progressOf(track, state.routeId, state.position + PLAYER_Z);

  for (const car of state.traffic) {
    // Only cars on the same road, so both positions are measured across the same road
    if (car.route !== state.routeId || !onYourRoad(state, track, car)) continue;
    const { length, halfWidth } = carBox(car);
    const gap = progressOf(track, car.route, car.z) - playerZ; // + = it's in front
    if (Math.abs(gap) >= length) continue;
    const dx = state.playerX - trafficCarX(track, car);
    if (Math.abs(dx) >= CAR_HALF_WIDTH + halfWidth) continue;
    return hit(state, car, gap, dx, length, CAR_HALF_WIDTH + halfWidth);
  }
  return null;
}

/**
 * Checks for a near miss, gripping or drifting: overtaking a car that came close alongside
 * without touching it. Counted once it's safely behind. Returns the side the car was on
 * (-1 left, +1 right), or 0 if none.
 */
export function checkNearMiss(state: GameState, track: Track): -1 | 0 | 1 {
  if (state.phase !== 'racing') return 0;
  const playerZ = progressOf(track, state.routeId, state.position + PLAYER_Z);
  const counts = !state.crash && state.ghostTimer <= 0 && state.speed >= MAX_SPEED * 0.45;
  let side: -1 | 0 | 1 = 0;
  for (const car of state.traffic) {
    if (car.route !== state.routeId || !onYourRoad(state, track, car)) continue;
    const { length } = carBox(car);
    const gap = progressOf(track, car.route, car.z) - playerZ;
    if (gap >= length) {
      // Ahead of you: a fresh pass
      car.passDx = undefined;
      car.touched = false;
    } else if (gap > -length) {
      const dx = state.playerX - trafficCarX(track, car);
      if (!counts) car.touched = true;
      if (car.passDx === undefined || Math.abs(dx) < Math.abs(car.passDx)) car.passDx = dx;
    } else if (car.passDx !== undefined) {
      if (!car.touched && counts && Math.abs(car.passDx) <= NEAR_MISS_REACH) side = car.passDx > 0 ? -1 : 1;
      car.passDx = undefined;
    }
  }
  return side;
}

/**
 * OutRun 2 SP slipstreaming: returns 0..1 draft strength when tucked behind traffic ahead
 * on the same road (stronger the closer you approach the rear bumper; trucks cast a wider wake).
 */
export function computeSlipstream(state: GameState, track: Track): number {
  if (
    state.phase !== 'racing' ||
    state.crash ||
    state.speed < MAX_SPEED * 0.5
  ) {
    return 0;
  }
  const playerZ = progressOf(track, state.routeId, state.position + PLAYER_Z);
  const maxDist = 20 * SEGMENT_LENGTH;
  let best = 0;
  for (const car of state.traffic) {
    if (car.route !== state.routeId || !onYourRoad(state, track, car)) continue;
    const gap = progressOf(track, car.route, car.z) - playerZ;
    if (gap < CAR_LENGTH * 0.85 || gap > maxDist) continue;
    const wakeHalfWidth =
      car.kind === 'truck'
        ? 0.44
        : car.kind === 'camper'
          ? 0.4
          : car.kind === 'surfWagon'
            ? 0.38
            : car.kind === 'police'
              ? 0.36
              : car.kind === 'superbike'
                ? 0.26
                : 0.34;
    const absDx = Math.abs(state.playerX - trafficCarX(track, car));
    if (absDx >= wakeHalfWidth) continue;
    const distFactor = 1 - (gap - CAR_LENGTH * 0.85) / (maxDist - CAR_LENGTH * 0.85);
    const laneFactor = 1 - (absDx / wakeHalfWidth) * 0.55;
    const strength = Math.max(0, Math.min(1, distFactor * laneFactor));
    if (strength > best) best = strength;
  }
  return best;
}

function hit(state: GameState, car: TrafficCar, gap: number, dx: number, carLength: number, touchWidth: number): Impact {
  const away: -1 | 1 = dx > 0 ? 1 : dx < 0 ? -1 : Math.random() < 0.5 ? -1 : 1;
  car.touched = true;
  state.weaveChain = 0;
  // How far the boxes overlap across the road (0 = just touching, 1 = fully)
  const acrossOverlap = 1 - Math.abs(dx) / touchWidth;
  const closing = gap > 0 ? state.speed - car.speed : car.speed - state.speed;
  // Shoved on, but never much past its own pace
  const shoveCap = Math.max(car.speed, car.cruise + MAX_SPEED * 0.06);
  const wasDrifting = state.driftDir !== 0;
  state.bumpCooldown = BUMP_COOLDOWN;

  // A clipped corner or alongside: a side-swipe. OutRun 2 SP drift shield preserves speed & keeps the slide alive!
  if (acrossOverlap < SWIPE_OVERLAP || closing <= 0) {
    state.playerX += away * (touchWidth - Math.abs(dx));
    state.lateralVelocity = away * Math.min(3, 1.15 + Math.abs(state.lateralVelocity) * 0.5);
    if (!wasDrifting) {
      state.speed *= 0.93;
      state.driftDir = 0;
      state.driftCharge = 0;
    }
    state.shake = Math.max(state.shake, wasDrifting ? 0.22 : 0.35);
    return 'bump';
  }

  // Head-on enough and fast: sideways 3D barrel roll, or on huge impacts a classic OutRun
  // bonnet-down vertical forward flip!
  if (closing >= CRASH_SPEED) {
    startCrash(state, away, closing >= BIG_CRASH_SPEED);
    // The other car is shoved on down the road
    car.speed = Math.min(shoveCap, car.speed + closing * 0.4);
    car.z += (carLength - Math.abs(gap)) * (gap > 0 ? 1 : -1);
    car.z = Math.max(0, car.z);
    return 'crash';
  }

  // Low-speed shunt: drifting shields speed loss and glances cleanly aside
  const strength = closing / CRASH_SPEED; // 0..1
  if (gap > 0) {
    if (!wasDrifting) {
      state.speed = Math.max(0, car.speed - closing * 0.35);
      state.driftDir = 0;
      state.driftCharge = 0;
    }
    car.speed = Math.min(shoveCap, car.speed + closing * 0.3);
    car.z += carLength - gap;
  } else {
    // Hit from behind: you get shoved forward, it brakes
    state.speed = state.speed + closing * 0.4;
    car.speed = Math.max(0, car.speed - closing * 0.4);
  }
  state.lateralVelocity = away * (0.9 + strength * 1.4);
  state.shake = Math.max(state.shake, (wasDrifting ? 0.2 : 0.3) + strength * 0.35);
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
  // Scrubs off about half your speed in all, so you're soon back in the flow
  const airborne = crash.time < crashAirTime(crash);
  state.speed *= Math.exp(-(airborne ? 0.6 : 1.0) * dt);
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
