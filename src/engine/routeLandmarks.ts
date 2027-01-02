import type { GateKind, LandmarkKind, Route, RouteId } from '../types';
import type { ArcadeCourseId } from './arcadeCourses';

// The shared road gets a marquee; each branch then has a silhouette of its own.
const FEATURES: Record<RouteId, LandmarkKind> = {
  trunk: 'sunsetMarquee', forest: 'forestLookout', beach: 'boardwalkWheel',
  ruins: 'sunDial', woods: 'timberTrestle', neon: 'neonJukebox', coast: 'marinaSails',
  temple: 'jackalGate', autumn: 'autumnMill', mist: 'mistViaduct', canyon: 'canyonNeedle',
  downtown: 'decoCrown', causeway: 'bridgeTower', desert: 'desertObservatory', surf: 'surfWave',
};
export const LANDMARK_KINDS = [...Object.values(FEATURES), 'bridgeHanger'] as const;
/** Scenery that doesn't get in the way of a landmark */
const LOW_COVER: ReadonlySet<string> = new Set(['dryShrub', 'bush', 'bracken', 'rubble']);
export const BRIDGE_LENGTH = 96;
export const BRIDGE_SCALE = 1.8;

/** Place the feature after decorating. `end` excludes a fork or the earliest movable finish. */
export function stageLandmark(route: Route, end: number, outerSide: -1 | 0 | 1): void {
  const road = route.segments;
  const bridge = route.id === 'causeway';
  const extent = bridge ? BRIDGE_LENGTH : 0;
  const last = Math.floor(end) - extent - 18;
  if (last < 48) return;
  const target = Math.min(last, route.id === 'trunk' ? 210 : end * 0.54);
  const first = Math.min(last, Math.max(60, Math.floor(target - 150)));
  let site = first, best = Infinity;
  for (let i = first; i <= Math.min(last, target + 150); i += 3) {
    // Prefer a legible approach and, for the bridge, a gentle span beyond a crest.
    let score = Math.abs(i - target) / 240;
    for (let k = -48; k <= extent; k += 12) score += Math.abs(road[i + k].curve) * 0.35;
    if (bridge) {
      const approach = road[i - 36].p1.world.y;
      if (approach > road[i - 48].p1.world.y && approach >= road[i].p1.world.y) score -= 0.7;
    }
    if (score < best) { site = i; best = score; }
  }
  const seg = road[site];
  const side = (site < 460 && outerSide) || (seg.waterSide ? -seg.waterSide : outerSide) || -1;
  // Open a sightline, keeping low cover, direction signs, and the opposite verge.
  for (let i = Math.max(0, site - 100); i <= site + extent + 5; i++) {
    road[i].sprites = road[i].sprites.filter(sp => sp.offset === 0 ||
      (!bridge && Math.sign(sp.offset) !== side) || sp.kind.startsWith('chevron') ||
      LOW_COVER.has(sp.kind));
  }
  if (!bridge) {
    seg.sprites.push({ kind: FEATURES[route.id], offset: side * 2.85, scale: 2.6 });
    return;
  }
  for (let step = 0; step <= BRIDGE_LENGTH; step++) {
    const slice = road[site + step];
    slice.bridgeStep = step;
    if (step === 0 || step === BRIDGE_LENGTH || step % 8 === 0) {
      slice.sprites.push({ kind: step % BRIDGE_LENGTH === 0 ? 'bridgeTower' : 'bridgeHanger', offset: 0, scale: BRIDGE_SCALE });
    }
  }
}

/** What each arcade course opens with: a gateway over the road, its opening a little wider than the tarmac */
const GATES: Record<ArcadeCourseId, readonly [kind: GateKind | 'mistViaduct', scale: number]> = {
  miamiSunrise: ['gateDeco', 2.8],
  pacificSwell: ['gateWave', 6.6],
  amalfiGrand: ['gateCampanile', 3.3],
  goldenAutumn: ['gateTrestle', 4.2],
  pharaohsRun: ['gateJackal', 5.35],
  alpineSummit: ['mistViaduct', 10.4],
  mojaveNeon: ['gateRock', 5],
  midnightExpress: ['gateJukebox', 5.5],
  alpineCliffs: ['mistViaduct', 10.4],
};
export const GATE_KINDS = Object.values(GATES).map(([kind]) => kind);
/** Far enough from the grid to fit the tallest on screen */
export const GATE_AT = 210;
/** Tall scenery is cleared this far in front of it, and just behind */
const GATE_SIGHT = 80;

export function stageGate(route: Route, course: ArcadeCourseId): void {
  const road = route.segments;
  for (let i = GATE_AT - GATE_SIGHT; i <= GATE_AT + 4; i++) {
    road[i].sprites = road[i].sprites.filter((sp) => sp.offset === 0 || LOW_COVER.has(sp.kind));
  }
  const [kind, scale] = GATES[course];
  road[GATE_AT].sprites.push({ kind, offset: 0, scale });
}
