import { FORK_SEPARATION } from './constants';
import type { ForkChoice, RoadSegment, RouteId, Track } from '../types';

/** The routes each fork splits into (left, right). Every road forks three times before it finishes. */
export const ROUTE_TREE: Partial<Record<RouteId, { left: RouteId; right: RouteId }>> = {
  trunk: { left: 'forest', right: 'beach' },
  forest: { left: 'ruins', right: 'woods' },
  beach: { left: 'neon', right: 'coast' },
  ruins: { left: 'temple', right: 'desert' },
  woods: { left: 'mist', right: 'autumn' },
  neon: { left: 'downtown', right: 'causeway' },
  coast: { left: 'canyon', right: 'surf' },
};

/** Every route, parents before children */
export const ALL_ROUTES: RouteId[] = [
  'trunk', 'forest', 'beach', 'ruins', 'woods', 'neon', 'coast',
  'temple', 'desert', 'mist', 'autumn', 'downtown', 'causeway', 'canyon', 'surf',
];

/**
 * Signature lighting arc [start, end] for each Biome (0 = bright day, 0.5 = golden/coral sunset,
 * 1.0 = electric midnight). Replaces the old forced Stage-4 night timer so Autumn Valley glows in
 * warm golden hour, Alpine Snow Pass shines in crisp alpenglow, Desert sweeps into starlit Vegas
 * neon, and Downtown/Causeway dive into rainy midnight!
 */
export const BIOME_LIGHTING: Record<RouteId, readonly [start: number, end: number]> = {
  trunk: [0.0, 0.14],
  forest: [0.06, 0.24],
  beach: [0.02, 0.18],
  ruins: [0.22, 0.44],
  woods: [0.18, 0.36],
  neon: [0.42, 0.72],
  coast: [0.1, 0.32],
  temple: [0.46, 0.74],
  desert: [0.12, 0.88],
  mist: [0.24, 0.56],
  autumn: [0.24, 0.46],
  downtown: [0.76, 1.0],
  causeway: [0.7, 0.96],
  canyon: [0.12, 0.4],
  surf: [0.32, 0.62],
};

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

/**
 * Cumulative OutRun-style route difficulty in [-1, +1] across the whole path from trunk:
 * every right-hand turn ramps up hairpins and traffic density, while left-hand paths stay
 * smoother and more forgiving (L-L-L = -0.9 easiest, R-R-R = +1.0 expert).
 */
export function cumulativeDifficulty(id: RouteId): number {
  if (id === 'trunk') return 0;
  let score = 0;
  let depth = 0;
  let cur: RouteId | undefined = id;
  while (cur && cur !== 'trunk') {
    let parent: RouteId | undefined;
    for (const [p, kids] of Object.entries(ROUTE_TREE) as Array<[RouteId, { left: RouteId; right: RouteId }]>) {
      if (kids.left === cur) {
        score -= 1;
        parent = p;
        break;
      }
      if (kids.right === cur) {
        score += 1;
        parent = p;
        break;
      }
    }
    depth += 1;
    cur = parent;
  }
  if (depth === 0) return 0;
  // Blend average fork bias with cumulative right-turn escalation so Stage 4 R-R-R hits +1.0
  const avg = score / depth;
  const depthBoost = score > 0 ? (depth - 1) * 0.14 : score < 0 ? -(depth - 1) * 0.05 : 0;
  return Math.max(-1, Math.min(1, avg * 0.72 + depthBoost));
}

/** Routes that end in a finish line */
export const FINISH_ROUTES: RouteId[] = ['temple', 'desert', 'mist', 'autumn', 'downtown', 'causeway', 'canyon', 'surf'];

/** Name shown on the results card */
export const ROUTE_NAMES: Record<RouteId, string> = {
  trunk: 'MIAMI STRIP',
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

/** Baked-enamel overhead gantry signboard colour for each route (high contrast with white highway lettering) */
export const ROUTE_SIGN_COLOURS: Record<RouteId, string> = {
  trunk: '#0b6e42',
  forest: '#0b6e42',
  beach: '#09708a',
  ruins: '#825e15',
  woods: '#0c5c38',
  neon: '#9e1355',
  coast: '#135ca3',
  temple: '#8c6512',
  autumn: '#b04812',
  mist: '#166694',
  canyon: '#367024',
  downtown: '#a31864',
  causeway: '#4c2c9e',
  desert: '#a63d14',
  surf: '#0a7585',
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
