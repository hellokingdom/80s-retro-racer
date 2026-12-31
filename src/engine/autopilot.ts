import type { GameState, Track } from '../types';
import {
  CENTRIFUGAL_FORCE,
  DRIFT_PROFILE,
  driftCentrifugalMult,
  DRIFT_MIN_SPEED_RATIO,
  gripCentrifugal,
  gripSteerScale,
  invertDriftLine,
  MAX_SPEED,
  SEGMENT_LENGTH,
  STEER_SPEED,
} from './constants';
import { clamp, lerp } from './projection';
import { forkOffset, segmentAt } from './route';
import { nextPickup } from './pickups';
import { AVOID_AHEAD, CAR_HALF_WIDTH } from './collision';
import { onYourRoad, progressOf, trafficCarX } from './traffic';
import { PLAYER_Z } from './constants';

export interface AutopilotCommand {
  /** Steering input in [-1, 1] */
  steer: number;
  drift: boolean;
  /** Desired speed in world units/sec */
  targetSpeed: number;
}

/** Segments scanned ahead for the next corner (~1.2s at full speed) */
const LOOK_AHEAD_SEGMENTS = Math.round((MAX_SPEED / SEGMENT_LENGTH) * 1.13);
/** Curve strength treated as a "real" corner */
const CORNER_CURVE = 1.0;
/** Lateral lane offsets (fraction of road half-width) */
const OUTSIDE_LANE = 0.62;
const APEX_LANE = 0.68;
const DRIFT_ENTER_CURVE = 1.9;
const DRIFT_EXIT_CURVE = 1.4;
/** Segments ahead to look for pickups, and how strongly they pull the line */
const PICKUP_LOOK_AHEAD = 60;
const PICKUP_PULL = 1;

/**
 * Racing-line autopilot.
 *
 * - Looks well ahead for the next corner, swings wide to the outside on the
 *   approach, clips the inside at the apex and drifts out wide on exit.
 * - Turns the desired lateral line into a steering command by inverting the
 *   simulation's lateral model (cancelling centrifugal push), so it holds the
 *   line instead of oscillating around it.
 * - Carries more speed on straights and eases off into tight corners.
 */
export function computeAutopilot(state: GameState, track: Track): AutopilotCommand {
  const route = track.routes[state.routeId];
  const baseIndex = Math.floor(state.position / SEGMENT_LENGTH) % route.segments.length;
  const current = route.segments[baseIndex];

  const speedFactor = clamp(state.speed / MAX_SPEED, 0.25, 1.15);
  const speedRatio = clamp(state.speed / MAX_SPEED, 0, 1.2);

  // Find the most relevant upcoming corner (strong curves matter more when near)
  let peak = 0;
  let peakScore = 0;
  for (let n = 0; n < LOOK_AHEAD_SEGMENTS; n++) {
    const c = segmentAt(track, state.routeId, baseIndex + n, state.forkChoice)?.curve ?? 0;
    const score = Math.abs(c) * (1 - 0.55 * (n / LOOK_AHEAD_SEGMENTS));
    if (score > peakScore) {
      peakScore = score;
      peak = c;
    }
  }

  // Racing line: outside before the corner, inside through it, outside on exit
  let targetX = 0;
  if (Math.abs(peak) > CORNER_CURVE) {
    const side = Math.sign(peak); // +1 = right-hander (inside is +x)
    const strength = clamp(Math.abs(peak) / 3, 0.35, 1);
    const apexWeight = clamp(Math.abs(current.curve) / Math.abs(peak), 0, 1);
    const outside = -side * OUTSIDE_LANE * strength;
    const inside = side * APEX_LANE * strength;
    targetX = outside + (inside - outside) * apexWeight * apexWeight;
  }

  // Go for the music pickups: steer onto the next row ahead (rows sit on the racing line
  // through bends, so this mostly matters on straights)
  const pickup = nextPickup(state, track, 2, PICKUP_LOOK_AHEAD);
  if (pickup) targetX = lerp(targetX, pickup.x, PICKUP_PULL);

  // Steer around traffic on the way: the nearest car ahead that's in the way moves the line
  // to whichever side of it is closer and still on the road
  targetX = avoidTraffic(state, track, targetX);

  // At the fork, drive down the centre of the chosen road
  const forkWeight = clamp(current.fork * 6, 0, 1);
  if (forkWeight > 0) {
    const side = state.forkChoice === 'left' ? -1 : 1;
    targetX = lerp(targetX, side * forkOffset(current), forkWeight);
  }

  // Desired lateral velocity to converge on the line
  const desiredLatVel = clamp((targetX - state.playerX) * 2.4, -1.3, 1.3);

  // Drift through sharp, sustained corners (and collect the exit boost)
  const curveAbs = Math.abs(current.curve);
  const canDrift = speedRatio >= Math.max(0.55, DRIFT_MIN_SPEED_RATIO) && Math.abs(state.playerX) < 0.95;
  const drifting = state.driftDir !== 0;
  const wantsDrift = canDrift && (drifting ? curveAbs > DRIFT_EXIT_CURVE : curveAbs > DRIFT_ENTER_CURVE);

  // Invert lateral model: lateralVelocity -> (targetLatVel - centrifugal)
  const centrifugal = drifting
    ? speedFactor *
      speedFactor *
      current.curve *
      CENTRIFUGAL_FORCE *
      driftCentrifugalMult(current.curve, state.driftDir)
    : gripCentrifugal(current.curve, speedFactor);
  const needed = desiredLatVel + centrifugal;

  let steer: number;
  if (drifting) {
    // Invert active drift line curve so autopilot tracks the exact racing line cleanly
    const gain = STEER_SPEED * DRIFT_PROFILE.steerMult * Math.max(0.05, speedFactor);
    const line = (needed / gain) * state.driftDir;
    steer = invertDriftLine(line) * state.driftDir;
  } else {
    steer = needed / (STEER_SPEED * gripSteerScale(speedFactor, current.curve) * speedFactor);
  }

  // Commit into the corner so the drift state machine triggers cleanly
  if (wantsDrift && !drifting) {
    const dir = Math.sign(current.curve);
    steer = dir * Math.max(Math.abs(steer), 0.45);
    if (Math.sign(steer) !== dir) steer = dir * 0.45;
  }

  // Speed: fast on straights, ease off for upcoming tight corners
  const boosting = state.boostTimer > 0;
  const cornerDrag = clamp(Math.abs(peak) * 0.012, 0, 0.055);
  const targetSpeed = boosting ? MAX_SPEED * 1.12 : MAX_SPEED * (0.97 - cornerDrag);

  return { steer: clamp(steer, -1, 1), drift: wantsDrift, targetSpeed };
}

/** Clear gap kept from a car when passing it (road half-widths, centre to centre) */
const PASS_CLEARANCE = CAR_HALF_WIDTH * 2 + 0.16;
/** How soon before reaching a car the autopilot starts moving round it */
const AVOID_SECONDS = 1.4;

function avoidTraffic(state: GameState, track: Track, targetX: number): number {
  const playerZ = progressOf(track, state.routeId, state.position + PLAYER_Z);
  // Everything we'll catch within AVOID_SECONDS
  const coming: Array<{ gap: number; x: number }> = [];
  let nearest = Infinity;
  for (const car of state.traffic) {
    if (car.route !== state.routeId || !onYourRoad(state, track, car)) continue;
    const gap = progressOf(track, car.route, car.z) - playerZ;
    if (gap < -SEGMENT_LENGTH * 1.5 || gap > AVOID_AHEAD || car.speed >= state.speed) continue;
    if (gap / (state.speed - car.speed) > AVOID_SECONDS) continue;
    coming.push({ gap, x: trafficCarX(track, car) });
    nearest = Math.min(nearest, gap);
  }
  // The first group of them: pick the way through that clears them all, nearest our line
  const group = coming.filter((c) => c.gap < nearest + 12 * SEGMENT_LENGTH);
  const clear = (x: number): boolean => group.every((c) => Math.abs(c.x - x) >= PASS_CLEARANCE);
  if (clear(targetX)) return targetX;
  // Stay on the road they're on (either half of a fork)
  const route = track.routes[state.routeId];
  const seg = route.segments[Math.floor(state.position / SEGMENT_LENGTH) % route.segments.length];
  const centre = Math.sign(group[0].x) * forkOffset(seg);
  const ways = [centre, ...group.flatMap((c) => [c.x - PASS_CLEARANCE - 0.01, c.x + PASS_CLEARANCE + 0.01])]
    .filter((x) => Math.abs(x - centre) <= 0.9 && clear(x))
    .sort((a, b) => Math.abs(a - state.playerX) - Math.abs(b - state.playerX));
  return ways[0] ?? targetX;
}
