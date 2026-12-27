import type { ForkChoice, GameState, RouteId, Track, TrafficCar } from '../types';
import { MAX_SPEED, SEGMENT_LENGTH } from './constants';
import { choicesTo, forkOffset, isOnPathTo, nextRouteId, roadDifficulty, sideOf } from './route';

/** Cars kept on the road around the player at once */
const TRAFFIC_COUNT = 12;
/**
 * Traffic speed range, as a share of the player's top speed. Brisk highway pace matching
 * the faster arcade speed so cars cruise smoothly down the road as you reel them in.
 */
const MIN_SPEED = 0.8;
const MAX_SPEED_SHARE = 0.93;
/** Vintage camper bus speed range: steady cruisers (62-72%) and brisk highway vans (76-86%) */
export const CAMPER_MIN_SPEED = 0.62;
export const CAMPER_MAX_SPEED = 0.86;
const CAMPER_SLOW_MAX = 0.72;
const CAMPER_FAST_MIN = 0.76;
/** Chance each spawned/recycled vehicle is a camper bus (capped by MAX_CAMPERS active) */
const CAMPER_SPAWN_CHANCE = 0.32;
const MAX_CAMPERS = 4;
/** Rare 80s Turbo Cola cab-over box truck (sightline blocker that holds its lane) */
export const TRUCK_MIN_SPEED = 0.56;
export const TRUCK_MAX_SPEED = 0.66;
const TRUCK_SPAWN_CHANCE = 0.14;
const MAX_TRUCKS = 2;
/** Distance ahead a faster sports car checks for a slower vehicle in its lane before overtaking */
const OVERTAKE_LOOK_AHEAD = 34 * SEGMENT_LENGTH;
/** Lateral speed (road half-widths/sec) when a faster sports car shifts lanes around a camper */
const LANE_CHANGE_SPEED = 1.2;
/** The three lane centres (the road has two dashed dividers) */
const LANES = [-2 / 3, 0, 2 / 3];
/** Campers favour the outer slow lanes (75%) and stay locked in whichever lane they pick */
const CAMPER_OUTER_LANES = [-2 / 3, 2 / 3];
/** Cars this far behind (segments) are moved ahead again... */
const RECYCLE_BEHIND = 20;
/** ...to somewhere this far ahead (segments), beyond the draw distance */
const RESPAWN_AHEAD_MIN = 200;
const RESPAWN_AHEAD_MAX = 360;
/** On a hard (right-hand) road cars come back closer, so the traffic is about half as far apart */
const HARD_ROAD_RESPAWN_AHEAD_MAX = 280;
/** Matches how long the renderer keeps drawing the other branch after the junction */
const OTHER_BRANCH_VISIBLE = 480;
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
function placeAt(
  track: Track,
  car: TrafficCar,
  progress: number,
  choices: ForkChoice[],
  otherCars: readonly TrafficCar[],
): void {
  const activeCampers = otherCars.reduce((n, c) => n + (c !== car && c.kind === 'camper' ? 1 : 0), 0);
  const activeTrucks = otherCars.reduce((n, c) => n + (c !== car && c.kind === 'truck' ? 1 : 0), 0);
  const roll = Math.random();
  const spawnTruck = activeTrucks < MAX_TRUCKS && roll < TRUCK_SPAWN_CHANCE;
  const spawnCamper = !spawnTruck && activeCampers < MAX_CAMPERS && roll < TRUCK_SPAWN_CHANCE + CAMPER_SPAWN_CHANCE;
  car.kind = spawnTruck ? 'truck' : spawnCamper ? 'camper' : 'car';

  const lane = spawnTruck
    ? (Math.random() < 0.85 ? pick(CAMPER_OUTER_LANES) : 0)
    : spawnCamper
      ? (Math.random() < 0.65 ? pick(CAMPER_OUTER_LANES) : 0)
      : pick(LANES);
  car.lane = lane;
  car.targetLane = lane;

  if (spawnTruck) {
    car.speed = MAX_SPEED * (TRUCK_MIN_SPEED + Math.random() * (TRUCK_MAX_SPEED - TRUCK_MIN_SPEED));
    car.paint = 0;
  } else if (spawnCamper) {
    // Roughly half are classic slow cruisers, half are brisker highway buses
    const fastBus = Math.random() < 0.45;
    const minShare = fastBus ? CAMPER_FAST_MIN : CAMPER_MIN_SPEED;
    const maxShare = fastBus ? CAMPER_MAX_SPEED : CAMPER_SLOW_MAX;
    car.speed = MAX_SPEED * (minShare + Math.random() * (maxShare - minShare));
    // Classic red & cream camper (0) shows up most often; other vintage two-tone paints share the rest
    car.paint = Math.random() < 0.42 ? 0 : 1 + Math.floor(Math.random() * 4);
  } else {
    car.speed = MAX_SPEED * (MIN_SPEED + Math.random() * (MAX_SPEED_SHARE - MIN_SPEED));
    car.paint = Math.floor(Math.random() * 64);
  }
  car.choices = choices;
  car.ahead = true;
  car.nearMissed = false;
  car.route = 'trunk';
  car.z = progress;
  followRoad(track, car);
}

/** Fresh traffic spread out ahead of the starting grid. */
export function spawnTraffic(track: Track): TrafficCar[] {
  const cars: TrafficCar[] = [];
  for (let i = 0; i < TRAFFIC_COUNT; i++) {
    const car: TrafficCar = {
      kind: 'car',
      route: 'trunk',
      z: 0,
      lane: 0,
      targetLane: 0,
      speed: 0,
      choices: [],
      paint: 0,
      ahead: true,
    };
    const ahead = GRID_CLEAR + ((RESPAWN_AHEAD_MAX - GRID_CLEAR) * (i + Math.random())) / TRAFFIC_COUNT;
    placeAt(track, car, ahead * SEGMENT_LENGTH, [randomChoice(), randomChoice(), randomChoice()], cars);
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
 * Lets faster sports cars switch smoothly into an open lane when catching a slower vehicle
 * (such as a camper bus) ahead. Camper buses never change lanes.
 */
function updateLaneOvertaking(cars: readonly TrafficCar[], dt: number): void {
  for (const car of cars) {
    if (car.kind !== 'car') {
      // Campers and box trucks hold their lane faithfully
      car.targetLane = car.lane;
      continue;
    }

    // Check whether a slower vehicle blocks our target lane ahead on the same route
    let blocked = false;
    for (const other of cars) {
      if (other === car || other.route !== car.route) continue;
      const gap = other.z - car.z;
      if (gap <= 0 || gap > OVERTAKE_LOOK_AHEAD) continue;
      if (other.speed >= car.speed - 20) continue;
      if (Math.abs(other.lane - car.targetLane) < 0.45) {
        blocked = true;
        break;
      }
    }

    if (blocked) {
      // Pick the nearest alternative lane that has no vehicle right alongside/ahead
      const candidates = LANES.filter((l) => Math.abs(l - car.targetLane) > 0.25)
        .sort((a, b) => Math.abs(a - car.lane) - Math.abs(b - car.lane));
      for (const cand of candidates) {
        const occupied = cars.some((other) => {
          if (other === car || other.route !== car.route) return false;
          const gap = other.z - car.z;
          return gap > -8 * SEGMENT_LENGTH && gap < OVERTAKE_LOOK_AHEAD && Math.abs(other.lane - cand) < 0.48;
        });
        if (!occupied) {
          car.targetLane = cand;
          break;
        }
      }
    }

    // Smoothly glide into targetLane
    const diff = car.targetLane - car.lane;
    if (Math.abs(diff) > 0.002) {
      const step = LANE_CHANGE_SPEED * dt;
      car.lane += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
    } else {
      car.lane = car.targetLane;
    }
  }
}

/**
 * Moves traffic forward and recycles cars that are behind you or on a road you can no
 * longer reach. Returns how many cars on your road you overtook this step.
 */
export function updateTraffic(state: GameState, track: Track, dt: number): number {
  const playerProgress = progressOf(track, state.routeId, state.position);
  let passes = 0;

  updateLaneOvertaking(state.traffic, dt);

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
      placeAt(
        track,
        car,
        playerProgress + ahead * SEGMENT_LENGTH,
        [0, 1, 2].map((d) => path[d] ?? randomChoice()),
        state.traffic,
      );
    }
  }
  return passes;
}
