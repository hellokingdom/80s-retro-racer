import type { Collectible, GameState, Track } from '../types';
import { PLAYER_Z, SEGMENT_LENGTH } from './constants';
import { segmentAt } from './route';
import { collectPickup, missPickup } from './score';

/** How close across the road (road half-widths) the car must be to collect a pickup */
export const PICKUP_REACH = 0.36;

/** Segment the car itself is on (it sits PLAYER_Z ahead of the camera) */
function carSegmentIndex(state: GameState): number {
  return Math.floor((state.position + PLAYER_Z) / SEGMENT_LENGTH);
}

/**
 * Collects the pickups the car has driven through since the last check (and counts the ones
 * it drove past as missed). Only while racing;
 * otherwise it just keeps up with the car.
 */
export function collectPickups(state: GameState, track: Track): { vinyls: number } {
  const carIdx = carSegmentIndex(state);
  if (state.phase !== 'racing') {
    state.pickupCheckedTo = carIdx + 1;
    return { vinyls: 0 };
  }
  let vinyls = 0;
  for (let i = Math.max(0, state.pickupCheckedTo); i <= carIdx; i++) {
    const seg = segmentAt(track, state.routeId, i, state.forkChoice);
    if (!seg) break;
    for (const p of seg.pickups) {
      if (state.collected.has(p.id)) continue;
      // At a fork, the notes on the other road aren't yours to miss
      if (seg.fork > 0 && Math.sign(p.x) !== (state.forkChoice === 'left' ? -1 : 1)) continue;
      // Each segment is only checked once, as the car reaches it: collected if close
      // enough, otherwise missed (and left floating there as you drive past)
      if (Math.abs(state.playerX - p.x) <= PICKUP_REACH) {
        state.collected.add(p.id);
        collectPickup(state, p.kind);
        if (p.kind === 'vinyl') vinyls += 1;
      } else {
        missPickup(state);
      }
    }
  }
  state.pickupCheckedTo = carIdx + 1;
  return { vinyls };
}

/** The next pickup still to collect within `range` segments ahead of the car (for the autopilot) */
export function nextPickup(state: GameState, track: Track, from: number, range: number): Collectible | null {
  const carIdx = carSegmentIndex(state);
  for (let n = from; n < range; n++) {
    const seg = segmentAt(track, state.routeId, carIdx + n, state.forkChoice);
    if (!seg) return null;
    if (seg.fork > 0) return null;
    for (const p of seg.pickups) {
      if (!state.collected.has(p.id)) return p;
    }
  }
  return null;
}
