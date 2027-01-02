import type { GameState } from '../types';
import { MAX_SPEED } from './constants';

/** How quickly the view widens and narrows: about 0.35 s to settle */
const FOV_SPRING = 12;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** How much wider than normal the view wants to be: opens up with speed, and more in a boost */
function wantedFov(state: GameState): number {
  if (state.phase === 'finished') return 0; // the camera's stopped
  const speed = clamp(state.speed / MAX_SPEED, 0, 1.25);
  return (
    Math.pow(clamp((speed - 0.32) / 0.68, 0, 1), 1.35) * 0.16 +
    clamp(state.boostTimer / 0.25, 0, 1) * 0.09 +
    clamp((speed - 1.0) * 0.25, 0, 0.06)
  );
}

/**
 * Eases the view towards that (a spring that doesn't overshoot). A boost starts, and kicks the
 * speed up, in a single step: following it directly made the whole road jump for a frame.
 */
export function updateCameraFov(state: GameState, dt: number): void {
  const pull = (wantedFov(state) - state.cameraFov) * FOV_SPRING * FOV_SPRING;
  state.cameraFovSpeed += (pull - 2 * FOV_SPRING * state.cameraFovSpeed) * dt;
  state.cameraFov += state.cameraFovSpeed * dt;
}
