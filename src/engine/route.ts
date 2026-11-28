import { FORK_SEPARATION } from './constants';
import type { ForkChoice, RoadSegment, RouteId, Track } from '../types';

/** Which route follows `id`. Only the trunk end is a real choice. */
export function nextRouteId(id: RouteId, choice: ForkChoice): RouteId {
  switch (id) {
    case 'trunk':
      return choice;
    case 'forest':
    case 'beach':
      return 'merge';
    case 'merge':
      return 'trunk';
  }
}

/** Segment `index` along `routeId`, continuing through following routes if it overruns. */
export function segmentAt(
  track: Track,
  routeId: RouteId,
  index: number,
  choice: ForkChoice,
): RoadSegment {
  let route = track.routes[routeId];
  let i = index;
  while (i >= route.segments.length) {
    i -= route.segments.length;
    route = track.routes[nextRouteId(route.id, choice)];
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
