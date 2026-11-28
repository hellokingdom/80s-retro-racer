import { FORK_SEPARATION } from './constants';
import type { ForkChoice, RoadSegment, RouteId, Track } from '../types';

/** Which route follows `id`: the trunk leads to the chosen branch, branches end the course. */
export function nextRouteId(id: RouteId, choice: ForkChoice): RouteId | null {
  return id === 'trunk' ? choice : null;
}

/**
 * Segment `index` along `routeId`, continuing onto the chosen branch if it runs past
 * the trunk. Undefined past the end of the course.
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
    const next = nextRouteId(route.id, choice);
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
