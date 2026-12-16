import type { ForkChoice, GameState, RouteId, Track, TrafficCar } from '../types';
import { MAX_SPEED, SEGMENT_LENGTH } from './constants';
import { choicesTo, forkOffset, isOnPathTo, nextRouteId, roadDifficulty, sideOf } from './route';

/** Cars kept on the road around the player at once */
const TRAFFIC_COUNT = 10;
/**
 * Traffic speed range, as a share of the player's top speed. Close to your pace, so you
 * reel cars in slowly and have time to pick a way past.
 */
const MIN_SPEED = 0.7;
const MAX_SPEED_SHARE = 0.86;
/** The three lane centres (the road has two dashed dividers) */
const LANES = [-2 / 3, 0, 2 / 3];
/** Cars this far behind (segments) are moved ahead again... */
const RECYCLE_BEHIND = 20;
/** ...to somewhere this far ahead (segments), beyond the draw distance */
const RESPAWN_AHEAD_MIN = 200;
const RESPAWN_AHEAD_MAX = 360;
/** On a hard (right-hand) road cars come back closer, so the traffic is about half as far apart */
const HARD_ROAD_RESPAWN_AHEAD_MAX = 280;
/** Matches how long the renderer keeps drawing the other branch after the junction */
const OTHER_BRANCH_VISIBLE = 380;
/** A car counts as passed once it is this far behind you (and as ahead again once this far in front) */
const PASS_MARGIN = 2;
/** No traffic on the starting grid */
const GRID_CLEAR = 60;

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const randomChoice = (): ForkChoice => (Math.random() < 0.5 ? 'left' : 'right');

/** Distance from the start line along the course (world units), whichever road it's on. */
export function progressOf(track: Track, route: RouteId, z: number): number {
  return track.offset[route] * SEGMENT_LENGTH + z;
}

/** A car's position across its road, in road half-widths (following its side of a fork) */
export function trafficCarX(track: Track, car: TrafficCar): number {
  const seg = track.routes[car.route].segments[Math.floor(car.z / SEGMENT_LENGTH)];
  if (!seg) return car.lane;
  const side = car.choices[track.depth[car.route]] === 'left' ? -1 : 1;
  return car.lane + side * forkOffset(seg);
}

/** Moves a car onto the next road(s) along its own fork choices once it runs off the end. */
function followRoad(track: Track, car: TrafficCar): void {
  while (car.z >= track.routes[car.route].length) {
    const next = nextRouteId(track, car.route, car.choices[track.depth[car.route]] ?? 'left');
    if (!next) {
      car.z = track.routes[car.route].length - 1;
      return;
    }
    car.z -= track.routes[car.route].length;
    car.route = next;
  }
}

/** Puts a car at a course distance along the roads its fork choices lead to. */
function placeAt(track: Track, car: TrafficCar, progress: number, choices: ForkChoice[]): void {
  car.lane = pick(LANES);
  car.speed = MAX_SPEED * (MIN_SPEED + Math.random() * (MAX_SPEED_SHARE - MIN_SPEED));
  car.choices = choices;
  car.ahead = true;
  car.paint = Math.floor(Math.random() * 64);
  car.route = 'trunk';
  car.z = progress;
  followRoad(track, car);
}

/** Fresh traffic spread out ahead of the starting grid. */
export function spawnTraffic(track: Track): TrafficCar[] {
  const cars: TrafficCar[] = [];
  for (let i = 0; i < TRAFFIC_COUNT; i++) {
    const car: TrafficCar = { route: 'trunk', z: 0, lane: 0, speed: 0, choices: [], paint: 0, ahead: true };
    const ahead = GRID_CLEAR + ((RESPAWN_AHEAD_MAX - GRID_CLEAR) * (i + Math.random())) / TRAFFIC_COUNT;
    placeAt(track, car, ahead * SEGMENT_LENGTH, [randomChoice(), randomChoice(), randomChoice()]);
    cars.push(car);
  }
  return cars;
}

/**
 * True if the car is on the road you're driving: your route (only heading your way once a
 * fork has split into two roads), or the side of the fork ahead that you're leaning to.
 */
export function onYourRoad(state: GameState, track: Track, car: TrafficCar): boolean {
  if (car.route === state.routeId) {
    if (!track.children[car.route]) return true;
    const seg = track.routes[car.route].segments[Math.floor(car.z / SEGMENT_LENGTH)];
    return !seg || forkOffset(seg) < 1 || car.choices[track.depth[car.route]] === state.forkChoice;
  }
  if (track.parent[car.route] === state.routeId) {
    return (sideOf(track, car.route) < 0 ? 'left' : 'right') === state.forkChoice;
  }
  // Still on a road you've already left (just behind the junction): only if it's heading your way
  if (isOnPathTo(track, car.route, state.routeId)) {
    const depth = track.depth[car.route];
    return car.choices[depth] === choicesTo(track, state.routeId)[depth];
  }
  return false;
}

/**
 * Moves traffic forward and recycles cars that are behind you or on a road you can no
 * longer reach. Returns how many cars on your road you overtook this step.
 */
export function updateTraffic(state: GameState, track: Track, dt: number): number {
  const playerProgress = progressOf(track, state.routeId, state.position);
  let passes = 0;

  for (const car of state.traffic) {
    car.z += car.speed * dt;
    followRoad(track, car);

    const gap = progressOf(track, car.route, car.z) - playerProgress;
    if (car.ahead && gap < -PASS_MARGIN * SEGMENT_LENGTH) {
      car.ahead = false;
      if (onYourRoad(state, track, car)) passes++;
    } else if (!car.ahead && gap > PASS_MARGIN * SEGMENT_LENGTH) {
      car.ahead = true; // it got back in front (you slowed down)
    }

    const behind = -gap > RECYCLE_BEHIND * SEGMENT_LENGTH;
    // On the other side of a fork you've passed: the other road stays visible for a while
    // after the junction, so only recycle once you're well down yours
    const reachable = isOnPathTo(track, car.route, state.routeId) || isOnPathTo(track, state.routeId, car.route);
    const otherSide = !reachable && state.position > OTHER_BRANCH_VISIBLE * SEGMENT_LENGTH;
    if (behind || otherSide) {
      const furthest = roadDifficulty(state.routeId) > 0 ? HARD_ROAD_RESPAWN_AHEAD_MAX : RESPAWN_AHEAD_MAX;
      const ahead = RESPAWN_AHEAD_MIN + Math.random() * (furthest - RESPAWN_AHEAD_MIN);
      // New cars follow your road so far; at forks still ahead of you they go either way
      const path = choicesTo(track, state.routeId);
      placeAt(track, car, playerProgress + ahead * SEGMENT_LENGTH, [0, 1, 2].map((d) => path[d] ?? randomChoice()));
    }
  }
  return passes;
}
