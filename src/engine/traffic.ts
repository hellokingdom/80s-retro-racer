import type { ForkChoice, GameState, Track, TrafficCar } from '../types';
import { MAX_SPEED, SEGMENT_LENGTH } from './constants';

/** Cars kept on the road around the player at once */
const TRAFFIC_COUNT = 7;
/** Traffic speed range, as a share of the player's top speed */
const MIN_SPEED = 0.45;
const MAX_SPEED_SHARE = 0.72;
/** The three lane centres (the road has two dashed dividers) */
const LANES = [-2 / 3, 0, 2 / 3];
/** Cars this far behind (segments) are moved ahead again... */
const RECYCLE_BEHIND = 20;
/** ...to somewhere this far ahead (segments), beyond the draw distance */
const RESPAWN_AHEAD_MIN = 200;
const RESPAWN_AHEAD_MAX = 360;
/** Matches how long the renderer keeps drawing the other branch after the junction */
const OTHER_BRANCH_VISIBLE = 260;
/** No traffic on the starting grid */
const GRID_CLEAR = 60;

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

/** Distance from the start line along the course, whichever road you are on. */
function progressOf(track: Track, route: TrafficCar['route'], z: number): number {
  return route === 'trunk' ? z : track.routes.trunk.length + z;
}

/** Puts a car at a course distance, on the trunk or on its branch. */
function placeAt(track: Track, car: TrafficCar, progress: number, branch: ForkChoice): void {
  const trunkLen = track.routes.trunk.length;
  car.lane = pick(LANES);
  car.speed = MAX_SPEED * (MIN_SPEED + Math.random() * (MAX_SPEED_SHARE - MIN_SPEED));
  car.branch = branch;
  if (progress < trunkLen) {
    car.route = 'trunk';
    car.z = progress;
  } else {
    car.route = branch;
    car.z = progress - trunkLen;
  }
}

/** Fresh traffic spread out ahead of the starting grid. */
export function spawnTraffic(track: Track): TrafficCar[] {
  const cars: TrafficCar[] = [];
  for (let i = 0; i < TRAFFIC_COUNT; i++) {
    const car: TrafficCar = { route: 'trunk', z: 0, lane: 0, speed: 0, branch: 'forest' };
    const ahead = GRID_CLEAR + ((RESPAWN_AHEAD_MAX - GRID_CLEAR) * (i + Math.random())) / TRAFFIC_COUNT;
    placeAt(track, car, ahead * SEGMENT_LENGTH, Math.random() < 0.5 ? 'forest' : 'beach');
    cars.push(car);
  }
  return cars;
}

/** Moves traffic forward and recycles cars that are behind you or on the other branch. */
export function updateTraffic(state: GameState, track: Track, dt: number): void {
  const playerProgress = progressOf(track, state.routeId, state.position);
  const playerOnBranch = state.routeId !== 'trunk';

  for (const car of state.traffic) {
    car.z += car.speed * dt;
    const route = track.routes[car.route];
    if (car.z >= route.length) {
      if (car.route === 'trunk') {
        car.z -= route.length;
        car.route = car.branch;
      } else {
        car.z = route.length - 1;
      }
    }

    const behind = playerProgress - progressOf(track, car.route, car.z) > RECYCLE_BEHIND * SEGMENT_LENGTH;
    // The other branch stays visible for a while after the junction, so only recycle later
    const otherBranch =
      playerOnBranch &&
      car.route !== 'trunk' &&
      car.route !== state.routeId &&
      state.position > OTHER_BRANCH_VISIBLE * SEGMENT_LENGTH;
    if (behind || otherBranch) {
      const ahead = RESPAWN_AHEAD_MIN + Math.random() * (RESPAWN_AHEAD_MAX - RESPAWN_AHEAD_MIN);
      // Ahead of a committed player: same branch. Still on the trunk: either branch.
      const branch: ForkChoice = playerOnBranch
        ? (state.routeId as ForkChoice)
        : Math.random() < 0.5
          ? 'forest'
          : 'beach';
      placeAt(track, car, playerProgress + ahead * SEGMENT_LENGTH, branch);
    }
  }
}
