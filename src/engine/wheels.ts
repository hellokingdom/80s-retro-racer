import type { GameState } from '../types';
import { FIXED_DT, MAX_SPEED } from './constants';

/** How fast the wheels look to turn at top speed, and when the rears are spinning up (radians a second) */
const TOP_RATE = 48;
const SPIN_RATE = 68;
/**
 * Furthest they turn between two frames (radians). Anything that repeats seems to run backwards
 * once it moves more than half its own spacing in a frame: a quarter turn for the rim's two
 * glints, and a little further than this for the tread
 */
const MAX_STEP = 1.2;
/** Turn per frame at which the spokes start to smear, and have gone (they'd run backwards at 0.63) */
const SMEAR_FROM = 0.12;
const SMEAR_TO = 0.48;
/** Full throttle below this share of top speed spins the rears */
const LAUNCH_SPEED = 0.25;
/** Hard braking locks the wheels for this long, then again briefly every so often, like ABS (seconds) */
const LOCK_TIME = 0.2;
const ABS_EVERY = 0.28;
const ABS_LOCK = 0.1;

/** True to life up to a crawl, then levelling off */
function rollingRate(speed: number): number {
  return TOP_RATE * (1 - Math.exp((-5.5 * Math.abs(speed)) / MAX_SPEED));
}

/** Time between drawn frames (seconds): never under a simulation step, as the wheels only move with those */
function frameTime(state: GameState): number {
  return Math.max(FIXED_DT, state.frameTime);
}

/** Turns the player's wheels: the rears spin up off the line and in a slide, and hard braking locks them */
export function updateWheels(state: GameState, throttle: number, burnout: boolean, dt: number): void {
  const pace = state.speed / MAX_SPEED;
  const rolling = rollingRate(state.speed);
  let rear = rolling;
  let front = rolling;
  const braking = state.isBraking && !burnout && !state.driftDir && !state.crash && pace > 0.15;
  state.wheelBrakeTime = braking ? state.wheelBrakeTime + dt : 0;

  if (burnout) {
    rear = SPIN_RATE;
  } else if (braking) {
    const biting = state.wheelBrakeTime < LOCK_TIME;
    const locked = biting || state.wheelBrakeTime % ABS_EVERY < ABS_LOCK;
    front *= locked ? 0 : 0.55;
    rear *= biting ? 0.1 : 0.65;
  } else if (state.driftDir && !state.crash) {
    const slide = Math.min(1, Math.abs(state.driftAngle) / 0.5) * (0.5 + 0.5 * throttle);
    rear += (SPIN_RATE - rear) * slide;
  } else if (state.phase === 'racing' && throttle > 0.6 && pace < LAUNCH_SPEED && !state.crash) {
    rear += (SPIN_RATE - rear) * throttle * (1 - pace / LAUNCH_SPEED);
  }

  const limit = MAX_STEP / frameTime(state);
  const ease = 1 - Math.exp(-dt * (braking ? 45 : 16));
  const next = ([rear, front] as const).map((target, i) => {
    const rate = state.wheelRate[i];
    return Math.min(limit, rate + (target - rate) * ease);
  });
  state.wheelRate = [next[0], next[1]];
  state.wheelTurn = [state.wheelTurn[0] + next[0] * dt, state.wheelTurn[1] + next[1] * dt];
}

/** The wheels have just locked under hard braking */
export function wheelsBiting(state: GameState): boolean {
  return state.wheelBrakeTime > 0 && state.wheelBrakeTime < LOCK_TIME;
}

/** How far a wheel's spokes have smeared into a blur (0 to 1). Sooner at a low frame rate */
export function wheelBlur(state: GameState, wheel: 0 | 1): number {
  const step = state.wheelRate[wheel] * frameTime(state);
  const t = Math.min(1, Math.max(0, (step - SMEAR_FROM) / (SMEAR_TO - SMEAR_FROM)));
  return t * t * (3 - 2 * t);
}
