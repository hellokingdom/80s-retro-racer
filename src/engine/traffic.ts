import type { ForkChoice, GameState, RouteId, Track, TrafficCar, TrafficPlan, TrafficVehicleKind } from '../types';
import { DRAW_DISTANCE, MAX_SPEED, PLAYER_Z, SEGMENT_LENGTH } from './constants';
import { choicesTo, cumulativeDifficulty, forkOffset, isOnPathTo, nextRouteId, segmentAt, sideOf } from './route';

/**
 * Traffic comes in patterns rather than as scattered cars. A pattern is a handful of vehicles
 * sharing one speed, so it reaches you as laid out, with a breather after it. Gaps are
 * measured in beats at top speed, so weaving through falls in time with the music.
 *
 * How hard patterns get follows `intensity` (0..1): it climbs from the start of a course to
 * its finish, and harder courses start further up and end higher. It decides which patterns
 * and vehicles appear, how tight they are and how much slower than you they drive.
 *
 * Every vehicle has a job: wagons and campers amble along on the left, trucks block the
 * view, cars go anywhere and overtake, superbikes weave on the right, police come after you.
 */

/** Segments you cover per second flat out */
const TOP_SEGS = MAX_SPEED / SEGMENT_LENGTH;
/** New traffic only ever appears this far ahead (segments), out of sight */
const SPAWN_AHEAD = DRAW_DISTANCE + 10;
/** Vehicles this far behind you (segments) are dropped */
const DROP_BEHIND = 20;
/** Most vehicles about at once */
const MAX_VEHICLES = 48;
/** No traffic on the starting grid, and how fast it's rolling at GO (share of top speed) */
const GRID_CLEAR = 45;
const GRID_ROLL = 0.35;
/** Matches how long the renderer keeps drawing the other branch after the junction */
const OTHER_BRANCH_VISIBLE = 480;
/** A car counts as passed once it is this far behind you (and as ahead again once this far in front) */
const PASS_MARGIN = 2;
/** Nothing to meet this close to the finish (segments, about three seconds flat out), so nothing's in the way as you cross */
const FINISH_CLEAR = 450;
/** Beat length (seconds) to space patterns by when there's no beat, and its limits */
const DEFAULT_BEAT = 0.5;
const MIN_BEAT = 0.38;
const MAX_BEAT = 0.65;

/** Pattern speed (share of top speed) at intensity 0 and 1: slower traffic comes at you faster */
const STREAM_EASY = 0.82;
const STREAM_HARD = 0.74;

/** Lanes, left to right. UK rules: slow traffic keeps left, and overtaking is on the right. */
type Lane = -1 | 0 | 1;
const SLOW = -1;
const FAST = 1;
/** Lane centres are this far apart (road half-widths; the road has two dashed dividers) */
const LANE_X = 2 / 3;

// --- Driving ---
/** Closest a vehicle follows the one in front (segments, nose to nose) */
const FOLLOW_GAP = 5;
/** Speeding up and braking (share of top speed per second) */
const TRAFFIC_ACCEL = 0.12;
const TRAFFIC_BRAKE = 1.4;
/** Slowing faster than this (share of top speed per second) shows brake lights */
const BRAKE_LIGHT_AT = 0.04;
/** How long the indicator flashes before a lane change (seconds), and how fast it then moves over */
const SIGNAL_TIME = 0.8;
const LANE_CHANGE_SPEED = 1.15;
/** Nobody starts signalling, or moves over, when you're this close to reaching them (seconds) */
const SIGNAL_MIN_WARNING = 1.8;
const MOVE_MIN_WARNING = 0.9;
/** A vehicle catching a slower one overtakes from this far back (segments) */
const OVERTAKE_FROM = 16;
/** All three lanes must never be taken within this many segments of each other */
const WALL_WINDOW = 14;
/** An overtaker makes its move when you're this close to reaching it (seconds), and speeds up by this */
const OVERTAKE_CUE = 2.7;
const OVERTAKE_EXTRA = 0.07;

// --- Police ---
/** Police join you when you're this close (segments), hold this far ahead of you, for this long (seconds) */
const POLICE_JOIN = 20;
const POLICE_HOLD = 4;
const POLICE_TIME = 3.5;
/** ...and give up if other traffic is this close ahead of them (segments) */
const POLICE_ROOM = 45;
/** At least this many patterns between police */
const POLICE_EVERY = 6;

/**
 * Per-biome traffic flavor weights so each route feels geographically authentic:
 * - Beach / Surf / Coast / Miami Strip: Woodie surf wagons, campers, superbikes & Miami patrol
 * - Neon City / Downtown / Causeway: Highway Patrol cruisers, superbikes, box trucks & sports cars
 * - Desert Highway: Highway Patrol interceptors, superbikes, long-haul box trucks
 * - Forest / Woods / Autumn / Alpine Pass: campers, road-trip surf wagons & sports cars (no bikes in snow!)
 */
const BIOME_VEHICLE_WEIGHTS: Record<RouteId, Record<TrafficVehicleKind, number>> = {
  trunk:    { car: 0.30, camper: 0.12, truck: 0.10, superbike: 0.18, police: 0.12, surfWagon: 0.18 },
  beach:    { car: 0.24, camper: 0.18, truck: 0.06, superbike: 0.14, police: 0.08, surfWagon: 0.30 },
  surf:     { car: 0.22, camper: 0.20, truck: 0.04, superbike: 0.14, police: 0.04, surfWagon: 0.36 },
  coast:    { car: 0.24, camper: 0.14, truck: 0.08, superbike: 0.24, police: 0.10, surfWagon: 0.20 },
  neon:     { car: 0.30, camper: 0.04, truck: 0.14, superbike: 0.24, police: 0.26, surfWagon: 0.02 },
  downtown: { car: 0.30, camper: 0.02, truck: 0.16, superbike: 0.20, police: 0.30, surfWagon: 0.02 },
  causeway: { car: 0.28, camper: 0.04, truck: 0.14, superbike: 0.26, police: 0.26, surfWagon: 0.02 },
  desert:   { car: 0.26, camper: 0.10, truck: 0.16, superbike: 0.22, police: 0.24, surfWagon: 0.02 },
  canyon:   { car: 0.26, camper: 0.14, truck: 0.08, superbike: 0.26, police: 0.12, surfWagon: 0.14 },
  forest:   { car: 0.34, camper: 0.26, truck: 0.10, superbike: 0.06, police: 0.08, surfWagon: 0.16 },
  woods:    { car: 0.36, camper: 0.28, truck: 0.10, superbike: 0.04, police: 0.06, surfWagon: 0.16 },
  autumn:   { car: 0.30, camper: 0.22, truck: 0.12, superbike: 0.12, police: 0.10, surfWagon: 0.14 },
  mist:     { car: 0.44, camper: 0.34, truck: 0.12, superbike: 0.00, police: 0.06, surfWagon: 0.04 },
  ruins:    { car: 0.40, camper: 0.26, truck: 0.12, superbike: 0.10, police: 0.04, surfWagon: 0.08 },
  temple:   { car: 0.44, camper: 0.26, truck: 0.10, superbike: 0.10, police: 0.02, surfWagon: 0.08 },
};

/** Intensity at which each vehicle starts to appear */
const UNLOCK: Partial<Record<TrafficVehicleKind, number>> = { superbike: 0.25, truck: 0.3, police: 0.5 };

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const randomChoice = (): ForkChoice => (Math.random() < 0.5 ? 'left' : 'right');
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** What a place in a pattern is for; the vehicle filling it depends on the area */
type Role = 'quick' | 'slow' | 'truck' | 'bike' | 'police' | 'overtaker';
/** A place in a pattern: beats after its first vehicle, lane, and role */
interface Slot {
  beat: number;
  lane: Lane;
  role: Role;
}
interface Pattern {
  id: string;
  /** Intensity it needs, and past which it's retired */
  from: number;
  to?: number;
  /** How often it's picked at this intensity, by area */
  weight: (intensity: number, area: Record<TrafficVehicleKind, number>) => number;
  /** Sharpest bend it's fair on (curve) */
  maxCurve: number;
  /** Speed against the rest of the traffic (share of top speed) */
  speed?: number;
  /** Extra clear road in front of it or behind it, as it closes on or is caught by its neighbours (segments) */
  room?: number;
  /** Extra beats of clear road after it */
  rest?: number;
  /** `gap` is the beats between one move and the next */
  slots: (intensity: number, gap: number) => Slot[];
}

/** Blocks two lanes, leaving `open`; the second vehicle sits a little behind the first */
const leaveOpen = (beat: number, open: Lane): Slot[] =>
  ([FAST, 0, SLOW] as const)
    .filter((l) => l !== open)
    .map((lane, i) => ({ beat: beat + i * 0.2, lane, role: lane === SLOW ? ('slow' as const) : ('quick' as const) }));

const PATTERNS: readonly Pattern[] = [
  {
    id: 'single',
    from: 0,
    weight: (i) => 1.5 - 1.45 * i,
    maxCurve: Infinity,
    slots: () => (Math.random() < 0.5 ? [{ beat: 0, lane: SLOW, role: 'slow' }] : [{ beat: 0, lane: pick([FAST, 0] as const), role: 'quick' }]),
  },
  {
    id: 'pair',
    from: 0,
    weight: (i) => 1.2 - 0.9 * i,
    maxCurve: Infinity,
    slots: (_, gap) =>
      Math.random() < 0.6
        ? [{ beat: 0, lane: SLOW, role: 'slow' }, { beat: gap, lane: 0, role: 'quick' }]
        : [{ beat: 0, lane: 0, role: 'quick' }, { beat: gap, lane: FAST, role: 'quick' }],
  },
  {
    // Both outer lanes: thread the middle (then dodge a car in it, later on)
    id: 'gate',
    from: 0.08,
    weight: (i) => 0.6 + 0.4 * i,
    maxCurve: 2.2,
    slots: (i, gap) => [...leaveOpen(0, 0), ...(i > 0.45 ? [{ beat: gap + 0.5, lane: 0, role: 'quick' } as const] : [])],
  },
  {
    // One car after another across the lanes
    id: 'slalom',
    from: 0.2,
    weight: (i) => 0.6 + 0.6 * i,
    maxCurve: 2.4,
    slots: (i, gap) => {
      const lanes: readonly Lane[] = Math.random() < 0.5 ? [0, SLOW, 0, FAST] : [0, FAST, 0, SLOW];
      return Array.from({ length: 3 + Math.round(i * 3) }, (_, n) => {
        const lane = lanes[n % 4];
        return { beat: n * gap, lane, role: lane === SLOW ? 'slow' : 'quick' };
      });
    },
  },
  {
    // A car stuck behind a slow one: it signals and pulls out as you arrive
    id: 'overtake',
    from: 0.22,
    weight: () => 1,
    maxCurve: 1.6,
    room: 15,
    slots: () => [{ beat: 0, lane: SLOW, role: 'overtaker' }, { beat: 0.65, lane: SLOW, role: 'slow' }],
  },
  {
    id: 'bikes',
    from: 0.25,
    weight: (_, area) => area.superbike * 7,
    maxCurve: 2.4,
    speed: 0.03,
    room: 35,
    slots: (i) => (i > 0.55 ? [{ beat: 0, lane: FAST, role: 'bike' }, { beat: 1.5, lane: FAST, role: 'bike' }] : [{ beat: 0, lane: FAST, role: 'bike' }]),
  },
  {
    id: 'convoy',
    from: 0.35,
    weight: (_, area) => area.truck * 6,
    maxCurve: 2.2,
    speed: -0.03,
    room: 35,
    slots: (i, gap) => [
      { beat: 0, lane: SLOW, role: 'truck' },
      { beat: 0.9, lane: SLOW, role: 'truck' },
      ...(i > 0.5 ? [{ beat: 1.8, lane: SLOW, role: 'truck' } as const] : []),
      ...(i > 0.6 ? [{ beat: 1.8 + gap, lane: 0, role: 'quick' } as const] : []),
    ],
  },
  {
    // Two lanes blocked at a time, the way through stepping across the road
    id: 'steps',
    from: 0.5,
    weight: (i) => 4.5 * (i - 0.35),
    maxCurve: 1.8,
    slots: (i, gap) => {
      const way: readonly Lane[] = Math.random() < 0.5 ? [-1, 0, 1, 0] : [1, 0, -1, 0];
      return Array.from({ length: 2 + Math.round(i * 2) }, (_, n) => leaveOpen(n * (gap + 0.5), way[n % 4])).flat();
    },
  },
  {
    id: 'police',
    from: 0.5,
    weight: (_, area) => area.police * 14,
    maxCurve: 2.2,
    speed: 0.02,
    room: 25,
    rest: 6,
    slots: () => [{ beat: 0, lane: FAST, role: 'police' }],
  },
];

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

/** Moves a car onto the next road(s) along its own fork choices. False once it's run out of road. */
function followRoad(track: Track, car: TrafficCar): boolean {
  while (car.z >= track.routes[car.route].length) {
    const next = nextRouteId(track, car.route, car.choices[track.depth[car.route]] ?? 'left');
    if (!next) {
      car.z = track.routes[car.route].length - 1;
      return false;
    }
    car.z -= track.routes[car.route].length;
    car.route = next;
  }
  return true;
}

/** Resolves which route a car will land on at `progress` along `choices`, for biome-aware spawning */
function routeAtProgress(track: Track, progress: number, choices: readonly ForkChoice[]): RouteId {
  let route: RouteId = 'trunk';
  let z = progress;
  while (z >= track.routes[route].length) {
    const next = nextRouteId(track, route, choices[track.depth[route]] ?? 'left');
    if (!next) break;
    z -= track.routes[route].length;
    route = next;
  }
  return route;
}

/** How far through the course a progress is (0 = start, 1 = finish) */
function courseShare(track: Track, progress: number): number {
  let end = 1;
  for (const [id, route] of Object.entries(track.routes) as Array<[RouteId, Track['routes'][RouteId]]>) {
    if (track.children[id]) continue;
    end = Math.max(end, track.offset[id] + (route.finishIndex ?? route.segments.length));
  }
  return clamp01(progress / SEGMENT_LENGTH / end);
}

/** 0..1: climbs along the course, from higher up and to a higher peak on harder ones */
export function trafficIntensity(track: Track, route: RouteId, progress: number): number {
  const hard = clamp01(((track.arcadeCourse?.difficulty ?? cumulativeDifficulty(route)) + 0.65) / 1.65);
  return mix(0.04 + 0.34 * hard, 0.56 + 0.44 * hard, courseShare(track, progress));
}

/** The vehicle for a place in a pattern, suited to the area */
function vehicleFor(role: Role, area: Record<TrafficVehicleKind, number>, intensity: number): TrafficVehicleKind {
  if (role === 'truck') return 'truck';
  if (role === 'bike') return 'superbike';
  if (role === 'police') return 'police';
  if (role !== 'slow') return 'car';
  const kinds = ['surfWagon', 'camper', 'truck'] as const;
  const weights = kinds.map((k) => (intensity >= (UNLOCK[k] ?? 0) ? area[k] * (k === 'truck' ? 0.6 : 1) : 0));
  // (Areas with few slow vehicles make up the rest with cars)
  let r = Math.random() * Math.max(0.3, weights[0] + weights[1] + weights[2]);
  for (let k = 0; k < kinds.length; k++) if ((r -= weights[k]) < 0) return kinds[k];
  return 'car';
}

/** Course progress at which you'd reach something `ahead` segments off now, doing `speed` (share of top) */
function meetingPoint(playerProgress: number, ahead: number, speed: number): number {
  return playerProgress + (ahead / (1.03 - speed)) * 1.03 * SEGMENT_LENGTH;
}

/**
 * Lays out the next pattern with its first vehicle at `start` (course progress). Leaves the
 * road empty (returns false) if you'd meet it at a fork, at the finish or past the end of the course.
 */
function layPattern(state: GameState, track: Track, playerProgress: number, start: number): boolean {
  const plan = state.trafficPlan;
  const path = choicesTo(track, state.routeId);
  const heading = (first: ForkChoice): ForkChoice[] => [0, 1, 2].map((d) => path[d] ?? (d === path.length ? first : randomChoice()));
  const choices = heading(state.forkChoice);

  // Judge it by where you'll meet it, not where it starts out
  const ahead = (start - playerProgress) / SEGMENT_LENGTH;
  const metAt = meetingPoint(playerProgress, ahead, STREAM_EASY);
  const metRoute = routeAtProgress(track, metAt, choices);
  const intensity = trafficIntensity(track, metRoute, metAt);
  const stream = mix(STREAM_EASY, STREAM_HARD, intensity);
  const met = Math.floor((meetingPoint(playerProgress, ahead, stream) - playerProgress + state.position) / SEGMENT_LENGTH);
  const line = track.routes[metRoute].finishIndex;
  if (line !== undefined && met + track.offset[state.routeId] > track.offset[metRoute] + line - FINISH_CLEAR) return false;
  let curve = 0;
  for (let n = 0; n <= 240; n += 12) {
    const seg = segmentAt(track, state.routeId, met + n, state.forkChoice);
    if (!seg) break;
    if (seg.fork > 0 && n <= 120) return false;
    curve = Math.max(curve, Math.abs(seg.curve));
  }

  const area = BIOME_VEHICLE_WEIGHTS[track.arcadeCourse?.trafficProfile ?? metRoute];
  const options = PATTERNS.filter(
    (p) =>
      intensity >= p.from &&
      curve <= p.maxCurve &&
      p.id !== plan.last &&
      (p.id !== 'police' || plan.sincePolice >= POLICE_EVERY),
  );
  const weights = options.map((p) => Math.max(0, p.weight(intensity, area)));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  const pattern = options.find((_, i) => (r -= weights[i]) < 0) ?? options[0];

  const speed = stream + (pattern.speed ?? 0);
  const beat = state.beatPeriod > 0 ? Math.min(MAX_BEAT, Math.max(MIN_BEAT, state.beatPeriod)) : DEFAULT_BEAT;
  const beatLength = beat * (1 - speed) * TOP_SEGS * SEGMENT_LENGTH;
  const room = (pattern.room ?? 0) * SEGMENT_LENGTH;
  const slots = pattern.slots(intensity, mix(2.6, 1.35, intensity));

  // Past a fork nobody knows yet which way you'll go, so both roads get the pattern
  const beyondFork = routeAtProgress(track, start + room, choices) !== state.routeId;
  for (const way of beyondFork ? [heading('left'), heading('right')] : [choices]) {
    for (const slot of slots) {
      const kind = vehicleFor(slot.role, area, intensity);
      const car: TrafficCar = {
        kind,
        route: 'trunk',
        z: start + room + slot.beat * beatLength,
        lane: slot.lane * LANE_X,
        targetLane: slot.lane * LANE_X,
        speed: speed * MAX_SPEED,
        cruise: speed * MAX_SPEED,
        eager: slot.role === 'overtaker',
        choices: way,
        paint: kind === 'camper' ? (Math.random() < 0.42 ? 0 : 1 + Math.floor(Math.random() * 4)) : Math.floor(Math.random() * 64),
        ahead: true,
        signal: 0,
        signalTime: 0,
        braking: false,
      };
      if (followRoad(track, car)) state.traffic.push(car);
    }
  }
  plan.last = pattern.id;
  plan.sincePolice = pattern.id === 'police' ? 0 : plan.sincePolice + 1;
  // The breather before the next one, shorter as it gets harder
  const beats = mix(4.4, 0.9, intensity) * (0.85 + Math.random() * 0.4) + (pattern.rest ?? 0);
  plan.gap = (beats * beatLength + room) / SEGMENT_LENGTH;
  return true;
}

/** Still on a road you can reach, or can be reached from */
const reachable = (track: Track, state: GameState, car: TrafficCar): boolean =>
  isOnPathTo(track, car.route, state.routeId) || isOnPathTo(track, state.routeId, car.route);

/** Lays patterns until traffic reaches out of sight. Each starts at `clear` segments ahead or further. */
function fillRoad(state: GameState, track: Track, clear: number): void {
  const player = progressOf(track, state.routeId, state.position);
  for (let guard = 0; guard < 20 && state.traffic.length < MAX_VEHICLES; guard++) {
    let front = -Infinity;
    for (const car of state.traffic) if (reachable(track, state, car)) front = Math.max(front, progressOf(track, car.route, car.z));
    const start = Math.max(front + state.trafficPlan.gap * SEGMENT_LENGTH, player + clear * SEGMENT_LENGTH);
    if (start > player + SPAWN_AHEAD * SEGMENT_LENGTH) return;
    if (!layPattern(state, track, player, start)) return;
  }
}

/** Fresh traffic ahead of the starting grid. */
export function spawnTraffic(state: GameState, track: Track): TrafficCar[] {
  state.traffic = [];
  state.trafficPlan = newTrafficPlan();
  fillRoad(state, track, GRID_CLEAR);
  for (const car of state.traffic) car.speed = GRID_ROLL * MAX_SPEED;
  return state.traffic;
}

export const newTrafficPlan = (): TrafficPlan => ({ gap: 0, last: '', sincePolice: POLICE_EVERY - 3 });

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

/** True if `b` is on the road `a` is driving along (their gap can be measured along it) */
function sharesRoad(track: Track, a: TrafficCar, b: TrafficCar): boolean {
  if (a.route === b.route) {
    if (!track.children[a.route]) return true;
    const seg = track.routes[a.route].segments[Math.floor(Math.max(a.z, b.z) / SEGMENT_LENGTH)];
    const depth = track.depth[a.route];
    return !seg || seg.fork === 0 || a.choices[depth] === b.choices[depth];
  }
  const [back, front] = isOnPathTo(track, a.route, b.route) ? [a, b] : [b, a];
  if (!isOnPathTo(track, back.route, front.route)) return false;
  const depth = track.depth[back.route];
  return back.choices[depth] === choicesTo(track, front.route)[depth];
}

/** Seconds until you reach a car (Infinity if you aren't catching it; 0 while alongside) */
function timeToPlayer(state: GameState, car: TrafficCar, gap: number): number {
  if (Math.abs(gap) < 8) return 0;
  const closing = (state.speed - car.speed) / SEGMENT_LENGTH;
  return gap > 0 && closing > 0 ? gap / closing : Infinity;
}

/** Speed, following distance, lane changes and police for one car. `others`: the rest on its road, by gap ahead (segments). */
function drive(state: GameState, track: Track, car: TrafficCar, others: Array<{ car: TrafficCar; gap: number }>, fromPlayer: number, dt: number): void {
  const mine = onYourRoad(state, track, car);
  const warning = mine ? timeToPlayer(state, car, fromPlayer) : Infinity;

  // The overtaker's cue
  if (car.eager && warning <= OVERTAKE_CUE) {
    car.eager = false;
    car.cruise += OVERTAKE_EXTRA * MAX_SPEED;
  }
  if (car.kind === 'superbike') {
    // Swings smoothly between the right and middle lanes
    car.swing = (car.swing ?? Math.random() * Math.PI * 2) + dt * 2.2;
    const next = LANE_X * 0.5 * (Math.sin(car.swing) + 1);
    car.lane += Math.max(-dt, Math.min(dt, next - car.lane));
    car.targetLane = car.lane + 0.35 * Math.cos(car.swing);
  }

  // Nearest vehicle in the way, in the lane it's in or the one it's moving to
  let leader: TrafficCar | null = null;
  let room = Infinity;
  const reach = car.kind === 'superbike' ? 0.34 : 0.3;
  for (const { car: other, gap } of others) {
    if (gap <= 0 || gap >= room) continue;
    const moving = other.kind === 'superbike' ? other.lane : other.targetLane;
    const mineTo = car.kind === 'superbike' ? car.lane : car.targetLane;
    if (Math.min(Math.abs(other.lane - car.lane), Math.abs(moving - car.lane), Math.abs(other.lane - mineTo)) > reach) continue;
    leader = other;
    room = gap;
  }

  let want = car.cruise;
  if (car.kind === 'police') want = policeSpeed(state, car, fromPlayer, mine, Math.min(room, nearestAhead(others)), dt);
  if (leader) want = Math.min(want, leader.speed + (room - FOLLOW_GAP) * SEGMENT_LENGTH * (room < FOLLOW_GAP ? 2 : 0.7));
  // ...and nobody runs into the back of you
  if (mine && fromPlayer < 0 && Math.abs(state.playerX - trafficCarX(track, car)) < 0.26) {
    want = Math.min(want, state.speed + (-fromPlayer - FOLLOW_GAP) * SEGMENT_LENGTH * 0.9);
  }
  const accel = car.pursuit ? 0.5 : TRAFFIC_ACCEL;
  const change = Math.max(-TRAFFIC_BRAKE * MAX_SPEED * dt, Math.min(accel * MAX_SPEED * dt, Math.max(0, want) - car.speed));
  car.speed += change;
  car.braking = change < -BRAKE_LIGHT_AT * MAX_SPEED * dt;

  if (car.kind === 'superbike') return;

  // Moving over
  const across = car.targetLane - car.lane;
  if (across !== 0) {
    const step = LANE_CHANGE_SPEED * dt;
    car.lane = Math.abs(across) <= step ? car.targetLane : car.lane + Math.sign(across) * step;
    if (car.lane === car.targetLane) car.signal = 0;
    return;
  }
  const lane = Math.round(car.lane / LANE_X) as Lane;
  if (car.signal !== 0) {
    // Indicating: go once it's flashed long enough and it's still safe, or give up
    car.signalTime += dt;
    if (!laneOpen(track, car, (lane + car.signal) as Lane, others)) car.signal = 0;
    else if (car.signalTime >= SIGNAL_TIME) {
      if (warning > MOVE_MIN_WARNING) car.targetLane = (lane + car.signal) * LANE_X;
      else car.signal = 0;
    }
    return;
  }
  // Held up by something slower: indicate and overtake, on the right if possible
  if (car.kind === 'car' && leader && room < OVERTAKE_FROM && leader.cruise < car.cruise - 0.01 * MAX_SPEED && warning > SIGNAL_MIN_WARNING) {
    const side = ([FAST, SLOW] as const).find((d) => Math.abs(lane + d) <= 1 && laneOpen(track, car, (lane + d) as Lane, others));
    if (side !== undefined) {
      car.signal = side;
      car.signalTime = 0;
    }
  }
}

const nearestAhead = (others: Array<{ gap: number }>): number =>
  others.reduce((near, o) => (o.gap > 0 ? Math.min(near, o.gap) : near), Infinity);

/** Room to move into a lane, on a gentle stretch, without closing off the last way through */
function laneOpen(track: Track, car: TrafficCar, lane: Lane, others: Array<{ car: TrafficCar; gap: number }>): boolean {
  const seg = track.routes[car.route].segments[Math.floor(car.z / SEGMENT_LENGTH)];
  if (!seg || seg.fork > 0 || Math.abs(seg.curve) > 2.4) return false;
  const x = lane * LANE_X;
  const taken = new Set<number>([lane]);
  for (const { car: other, gap } of others) {
    const inWay = Math.min(Math.abs(other.lane - x), Math.abs(other.targetLane - x)) < 0.45;
    if (inWay && gap > -9 && gap < OVERTAKE_FROM) return false;
    if (Math.abs(gap) < WALL_WINDOW) taken.add(Math.round(other.targetLane / LANE_X));
  }
  return taken.size < 3;
}

/** Police: once you catch them up they light up and sit just ahead for a bit, then let you go */
function policeSpeed(state: GameState, car: TrafficCar, gap: number, mine: boolean, clear: number, dt: number): number {
  if (car.pursuitTime === undefined && mine && gap > 0 && gap < POLICE_JOIN && state.speed > MAX_SPEED * 0.85) {
    car.pursuitTime = 0;
    car.pursuit = true;
  }
  if (!car.pursuit) return car.cruise;
  car.pursuitTime = (car.pursuitTime ?? 0) + dt;
  if (car.pursuitTime > POLICE_TIME || clear < POLICE_ROOM || state.crash || !mine) {
    car.pursuit = false;
    return car.cruise;
  }
  return Math.min(MAX_SPEED * 1.15, state.speed + (POLICE_HOLD - gap) * SEGMENT_LENGTH * 1.5);
}

/** Drives the traffic on, drops what's behind you and lays new patterns out of sight ahead. */
export function updateTraffic(state: GameState, track: Track, dt: number): void {
  const camera = progressOf(track, state.routeId, state.position);
  const player = camera + PLAYER_Z;
  const at = new Map(state.traffic.map((car) => [car, progressOf(track, car.route, car.z)]));

  for (const car of state.traffic) {
    const here = at.get(car)!;
    const others: Array<{ car: TrafficCar; gap: number }> = [];
    for (const other of state.traffic) {
      if (other === car) continue;
      const gap = (at.get(other)! - here) / SEGMENT_LENGTH;
      if (Math.abs(gap) < 60 && sharesRoad(track, car, other)) others.push({ car: other, gap });
    }
    drive(state, track, car, others, (here - player) / SEGMENT_LENGTH, dt);
  }

  state.traffic = state.traffic.filter((car) => {
    car.z += car.speed * dt;
    if (!followRoad(track, car)) return false;
    const gap = progressOf(track, car.route, car.z) - camera;
    if (car.ahead && gap < -PASS_MARGIN * SEGMENT_LENGTH) car.ahead = false;
    else if (!car.ahead && gap > PASS_MARGIN * SEGMENT_LENGTH) car.ahead = true; // it got back in front (you slowed down)
    // The other road stays visible for a while after a fork, so its cars go once you're well down yours
    return gap > -DROP_BEHIND * SEGMENT_LENGTH && (reachable(track, state, car) || state.position <= OTHER_BRANCH_VISIBLE * SEGMENT_LENGTH);
  });
  if (state.phase !== 'finished') fillRoad(state, track, SPAWN_AHEAD);
}
