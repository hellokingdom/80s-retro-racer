import { FORK_SEPARATION } from './constants';
import type { ForkChoice, RoadSegment, RouteId, Track } from '../types';

/** The routes each fork splits into (left, right). Every road forks three times before it finishes. */
export const ROUTE_TREE: Partial<Record<RouteId, { left: RouteId; right: RouteId }>> = {
  trunk: { left: 'forest', right: 'beach' },
  forest: { left: 'ruins', right: 'woods' },
  beach: { left: 'neon', right: 'coast' },
  coast: { left: 'desert', right: 'surf' },
  ruins: { left: 'temple', right: 'autumn' },
  woods: { left: 'mist', right: 'canyon' },
  neon: { left: 'downtown', right: 'causeway' },
};

/** Every route, parents before children */
export const ALL_ROUTES: RouteId[] = [
  'trunk', 'forest', 'beach', 'ruins', 'woods', 'neon', 'coast',
  'temple', 'autumn', 'mist', 'canyon', 'downtown', 'causeway', 'desert', 'surf',
];

/**
 * How hard each road is, after OutRun: at every fork the left road is the easy one (gentler
 * bends, fewer hairpins, lighter traffic) and the right road the hard one (more hairpins,
 * heavier traffic, but more music pickups). The shared road is in between.
 */
export type RoadDifficulty = -1 | 0 | 1;
export function roadDifficulty(id: RouteId): RoadDifficulty {
  for (const kids of Object.values(ROUTE_TREE)) {
    if (kids?.left === id) return -1;
    if (kids?.right === id) return 1;
  }
  return 0;
}

/** Routes that end in a finish line */
export const FINISH_ROUTES: RouteId[] = ['temple', 'autumn', 'mist', 'canyon', 'downtown', 'causeway', 'desert', 'surf'];

/** Name shown on the results card */
export const ROUTE_NAMES: Record<RouteId, string> = {
  trunk: 'SHARED ROAD',
  forest: 'FOREST',
  beach: 'BEACH',
  ruins: 'ANCIENT RUINS',
  woods: 'DEEP FOREST',
  neon: 'NEON CITY',
  coast: 'COAST HIGHWAY',
  temple: 'LOST TEMPLE',
  autumn: 'AUTUMN ROADS',
  mist: 'MISTY HOLLOW',
  canyon: 'CYPRESS RIDGE',
  downtown: 'DOWNTOWN',
  causeway: 'NEON CAUSEWAY',
  desert: 'DESERT HIGHWAY',
  surf: 'SURF COAST',
};

/** Map / HUD colour for each route */
export const ROUTE_COLOURS: Record<RouteId, string> = {
  trunk: '#f3eaff',
  forest: '#5cff9d',
  beach: '#2cf6ff',
  ruins: '#ffd56b',
  woods: '#1fbf6a',
  neon: '#ff2a85',
  coast: '#6ab7ff',
  temple: '#ffe27a',
  autumn: '#ff8a3a',
  mist: '#3fdc9a',
  canyon: '#9fe870',
  downtown: '#ff5fb0',
  causeway: '#b57aff',
  desert: '#ff9b4a',
  surf: '#9cf0e8',
};

/** Which route follows `id` given the choice at its fork; null where the course ends. */
export function nextRouteId(track: Track, id: RouteId, choice: ForkChoice): RouteId | null {
  return track.children[id]?.[choice] ?? null;
}

/** Which side of its parent's fork a route is on (-1 left, +1 right; 0 for the trunk) */
export function sideOf(track: Track, id: RouteId): -1 | 0 | 1 {
  const parent = track.parent[id];
  if (!parent) return 0;
  return track.children[parent]?.left === id ? -1 : 1;
}

/** The other road at the same fork */
export function siblingOf(track: Track, id: RouteId): RouteId | null {
  const parent = track.parent[id];
  if (!parent) return null;
  const kids = track.children[parent];
  return kids ? (kids.left === id ? kids.right : kids.left) : null;
}

/** True if `ancestor` is `id` or one of the routes leading to it */
export function isOnPathTo(track: Track, ancestor: RouteId, id: RouteId): boolean {
  let r: RouteId | undefined = id;
  while (r) {
    if (r === ancestor) return true;
    r = track.parent[r];
  }
  return false;
}

/** The fork choices that lead to a route, from the first fork down */
export function choicesTo(track: Track, id: RouteId): ForkChoice[] {
  const out: ForkChoice[] = [];
  let r: RouteId | undefined = id;
  while (r && track.parent[r]) {
    out.unshift(sideOf(track, r) < 0 ? 'left' : 'right');
    r = track.parent[r];
  }
  return out;
}

/**
 * Segment `index` along `routeId`, continuing onto the chosen roads at any forks it runs
 * past. Undefined past the end of the course.
 */
export function segmentAt(
  track: Track,
  routeId: RouteId,
  index: number,
  choice: ForkChoice,
): RoadSegment | undefined {
  let route = track.routes[routeId];
  let i = index;
  while (i >= route.segments.length) {
    i -= route.segments.length;
    const next = nextRouteId(track, route.id, choice);
    if (!next) return undefined;
    route = track.routes[next];
  }
  return route.segments[i];
}

/** Lateral centre of each road at a segment: one road at 0, or two at +/- split distance. */
export function forkOffset(seg: RoadSegment): number {
  return seg.fork * FORK_SEPARATION;
}

/** True when x is on neither road (single road, or either half of a forked road). */
export function isOffRoad(x: number, seg: RoadSegment): boolean {
  return Math.abs(Math.abs(x) - forkOffset(seg)) > 1.03;
}
