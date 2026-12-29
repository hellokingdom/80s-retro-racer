import type { RouteId } from '../types';
import { cumulativeDifficulty } from './route';
import type { ZoneId } from './track';

/**
 * The course, written out by hand. Edit this file to change the layout.
 *
 * OutRun style: the road forks two or three times, and there are five finishes.
 *
 *   START -> shared road -> FORK -+- forest -> FORK -+- ancient ruins  -> FINISH
 *                                 |                  '- deep forest    -> FINISH
 *                                 '- beach  -> FORK -+- neon city      -> FINISH
 *                                                    '- coast highway -> FORK -+- autumn roads   -> FINISH
 *                                                                              '- surf coast     -> FINISH
 *
 * Every number here is fixed, so the road is identical on every run. Roadside scenery
 * is placed by fixed per-zone patterns, so that is identical on every run too.
 *
 * Section fields (lengths in road segments, 1 segment = 200 world units):
 *   enter / hold / leave  ease into the curve, hold it, ease out
 *   curve                 bend per segment (+ right, - left; ~2 gentle, ~3.5 sharp)
 *   hill                  height change over the section, in segment units (+ up, - down)
 */

export interface SectionStep {
  type: 'section';
  zone: ZoneId;
  enter: number;
  hold: number;
  leave: number;
  curve: number;
  hill: number;
}

/** [enter, hold, leave, curve, hill] */
export type SectionShape = [number, number, number, number, number];

export interface ApproachStep {
  type: 'approach';
  zone: ZoneId;
  shapes: SectionShape[];
  /** Ground colours at the open midpoint and at the end (where the next biome takes over) */
  midLight: string;
  midDark: string;
  toLight: string;
  toDark: string;
  /** Sea rises into view on this side between these segment indices (relative to the approach start) */
  sea?: { side: -1 | 1; from: number; to: number; farEdge: number };
}

export interface ForkStep {
  type: 'fork';
  /** Which fork: sets its signs and roadside scenery (default: the first fork) */
  kind?: ForkKind;
}

/**
 * Every road forks three times before it finishes, so there are eight finishes.
 * main: forest or beach. forest: ancient ruins or deep forest. beach: neon city or the coast
 * highway. shore (on the coast highway): autumn roads or surf coast. ruins: lost temple or desert
 * roads. woods: misty hollow or cypress ridge. neon: downtown or the causeway.
 */
export type ForkKind = 'main' | 'forest' | 'beach' | 'shore' | 'ruins' | 'woods' | 'neon';

export interface FinishStep {
  type: 'finish';
  zone: ZoneId;
  /** Straight run-in before the finish line */
  lead: number;
  /** Straight run-off after the line while the car slows down */
  runoff: number;
}

export type CourseStep = SectionStep | ApproachStep | ForkStep | FinishStep;

const s = (
  zone: ZoneId,
  enter: number,
  hold: number,
  leave: number,
  curve: number,
  hill: number,
): SectionStep => ({ type: 'section', zone, enter, hold, leave, curve, hill });

/** Start line sits this many segments ahead of the starting grid */
export const START_LINE_SEGMENT = 30;

export type CourseLayoutSteps = Record<RouteId, CourseStep[]>;

const FOREST_APPROACH: ApproachStep = {
  type: 'approach',
  zone: 'forestApproach',
  shapes: [
    [60, 90, 60, -1.4, 6],
    [50, 110, 60, 0.9, -4],
  ],
  midLight: '#4a7a3c',
  midDark: '#3d6832',
  toLight: '#1c5e45',
  toDark: '#154b37',
};

const COAST_APPROACH: ApproachStep = {
  type: 'approach',
  zone: 'coastApproach',
  shapes: [
    [60, 90, 60, 1.4, -4],
    [50, 110, 60, -0.9, 2],
  ],
  midLight: '#8f9a5e',
  midDark: '#7d8851',
  toLight: '#ecd092',
  toDark: '#dfc07f',
  sea: { side: 1, from: 150, to: 430, farEdge: 18 },
};

const HAND_COURSE: CourseLayoutSteps = {
  // ---- Shared road: sunny Miami beachfront -> promenade -> lush palm boulevard ----
  trunk: [
    s('oceanDrive', 0, 120, 0, 0, 0), // start straight
    s('oceanDrive', 40, 80, 40, 2.0, 10),
    s('oceanDrive', 40, 60, 40, -2.4, -6),
    s('oceanDrive', 30, 70, 30, 2.6, -12),
    s('oceanDrive', 30, 60, 30, -2.2, 8),
    s('sunsetPromenade', 30, 100, 30, 0, 6), // long seafront straight
    s('sunsetPromenade', 30, 70, 30, 2.2, 16),
    s('sunsetPromenade', 30, 70, 30, -2.6, -18),
    s('sunsetPromenade', 30, 60, 30, 2.0, 12),
    s('sunsetPromenade', 30, 60, 30, -1.8, -10),
    s('sunsetPromenade', 30, 80, 30, 0, 4),
    s('palmCanopy', 30, 70, 30, -2.6, 12),
    s('palmCanopy', 30, 70, 30, 2.4, -10),
    s('palmCanopy', 30, 60, 30, -2.8, 10),
    s('palmCanopy', 30, 70, 30, 2.6, -14),
    s('palmCanopy', 30, 60, 30, -2.0, 10),
    s('palmCanopy', 30, 80, 30, 1.8, -8),
    s('palmCanopy', 25, 80, 25, 0, -4), // straight lead-in to the fork
    { type: 'fork', kind: 'main' }, // FOREST or BEACH
  ],

  // ---- Left: lush spring blossom hills (distinct from Autumn & Cypress later!) ----
  forest: [
    FOREST_APPROACH,
    s('blossomHills', 35, 90, 35, -2.8, 26),
    s('blossomHills', 35, 80, 35, 2.4, -14),
    s('blossomHills', 30, 75, 30, -2.0, 18),
    s('blossomHills', 30, 75, 30, 3.0, -20),
    s('blossomHills', 30, 75, 30, -2.8, -16),
    s('blossomHills', 30, 70, 30, 2.6, -8),
    s('blossomHills', 30, 85, 30, -2.2, 10),
    s('blossomHills', 30, 80, 30, 2.4, -8),
    s('blossomHills', 25, 60, 25, 0, 4), // straight lead-in to the fork
    { type: 'fork', kind: 'forest' }, // ANCIENT RUINS or DEEP FOREST
  ],

  // Forest, left: lost temple ruins, up to its own fork (~1,300 segments)
  ruins: [
    s('ancientRuins', 30, 80, 30, -2.6, 10),
    s('ancientRuins', 30, 80, 30, 3.0, -8),
    s('ancientRuins', 30, 70, 30, -3.2, 12),
    s('ancientRuins', 30, 110, 30, 0, 0), // colonnade straight
    s('ancientRuins', 25, 60, 25, 3.4, -14),
    s('ancientRuins', 30, 80, 30, -2.8, 8),
    s('ancientRuins', 30, 60, 30, 0, 4), // straight lead-in to the fork
    { type: 'fork', kind: 'ruins' }, // LOST TEMPLE or DESERT HIGHWAY
  ],

  // Ruins, left: the temple itself (~1,000 to the finish)
  temple: [
    s('egyptValley', 30, 80, 30, 2.6, -10),
    s('egyptValley', 30, 70, 30, -2.4, 6),
    s('egyptValley', 30, 100, 30, 0, 0), // processional way
    s('egyptValley', 30, 80, 30, 3.0, -6),
    s('egyptValley', 30, 70, 30, -2.2, 4),
    { type: 'finish', zone: 'egyptValley', lead: 120, runoff: 420 },
  ],

  // Woods, right: warm golden-hour autumn valley emerging from the dark green pines!
  autumn: [
    s('autumnRoad', 30, 80, 30, -2.4, 8),
    s('autumnRoad', 30, 80, 30, 2.8, -8),
    s('autumnRoad', 30, 110, 30, 0, 2), // leaf-covered straight
    s('autumnRoad', 30, 80, 30, -3.0, 6),
    s('autumnRoad', 30, 70, 30, 2.4, -4),
    { type: 'finish', zone: 'autumnRoad', lead: 120, runoff: 420 },
  ],

  // Forest, right: deep, misty pine forest, up to its own fork (~1,300 segments)
  woods: [
    s('deepForest', 30, 70, 30, 3.0, 12),
    s('deepForest', 30, 80, 30, -3.4, -10),
    s('deepForest', 30, 70, 30, 2.8, 8),
    s('deepForest', 30, 120, 30, 0, 0), // misty straight
    s('deepForest', 30, 90, 30, 2.6, -8),
    s('deepForest', 30, 90, 30, -3.0, 8),
    s('deepForest', 30, 60, 30, 0, 4), // straight lead-in to the fork
    { type: 'fork', kind: 'woods' }, // MISTY HOLLOW or CYPRESS RIDGE
  ],

  // Woods, left: lakeside valley -> high mountain pass -> snowy alpine summit
  mist: [
    s('patterdale', 30, 80, 30, -2.6, 8),
    s('patterdale', 30, 70, 30, 2.4, -6),
    s('kirkstonePass', 30, 90, 30, -2.2, 16),
    s('kirkstonePass', 30, 80, 30, 2.6, 12),
    s('alpinePass', 30, 90, 30, -2.4, 10),
    s('alpinePass', 30, 90, 30, 2.8, -6),
    s('alpinePass', 30, 80, 30, -2.0, 4),
    { type: 'finish', zone: 'alpinePass', lead: 120, runoff: 420 },
  ],

  // Coast highway, left: sunlit Amalfi cliffside village climbing into Mediterranean Cypress Ridge!
  canyon: [
    s('amalfiCoast', 30, 80, 30, 2.4, 10),
    s('amalfiCoast', 30, 80, 30, -2.4, -6),
    s('amalfiCoast', 30, 90, 30, 0, 6),
    s('cypressCanyon', 25, 70, 25, 2.8, -12),
    s('cypressCanyon', 25, 70, 25, -2.6, 8),
    s('cypressCanyon', 25, 70, 25, 2.4, 4),
    { type: 'finish', zone: 'cypressCanyon', lead: 120, runoff: 420 },
  ],

  // ---- Right: beach -> lively boardwalk ----
  beach: [
    COAST_APPROACH,
    s('miamiBeach', 30, 80, 30, 2.0, 4),
    s('miamiBeach', 30, 80, 30, -2.4, -6),
    s('miamiBeach', 30, 100, 30, 0, 2), // beachfront straight
    s('miamiBeach', 30, 80, 30, 2.6, 4),
    s('boardwalk', 30, 80, 30, -2.6, -8),
    s('boardwalk', 30, 85, 30, 2.4, 4),
    s('boardwalk', 30, 85, 30, -2.6, -4),
    s('boardwalk', 30, 60, 30, 0, 4), // straight lead-in to the fork
    { type: 'fork', kind: 'beach' }, // NEON CITY or COAST HIGHWAY
  ],

  // Beach, left: rising waterfront skyline into the neon metropolis
  neon: [
    s('midtownStrip', 25, 65, 25, -2.2, 12),
    s('midtownStrip', 25, 65, 25, 2.4, -10),
    s('midtownStrip', 25, 75, 25, -2.6, 8),
    s('midtownStrip', 25, 110, 25, 0, 0), // waterfront boulevard straight
    s('midtownStrip', 25, 65, 25, 2.4, 16),
    s('midtownStrip', 25, 65, 25, -2.2, -16),
    s('midtownStrip', 25, 60, 25, 0, 2), // straight lead-in to the fork
    { type: 'fork', kind: 'neon' }, // DOWNTOWN or NEON CAUSEWAY
  ],

  // Neon city, left: deep cyberpunk downtown core -> Midnight Expressway finale!
  downtown: [
    s('neonCity', 25, 75, 25, 2.6, 6),
    s('neonCity', 25, 75, 25, -2.4, -6),
    s('neonCity', 25, 95, 25, 0, 0),
    s('midnightExpressway', 25, 80, 25, 2.2, 8),
    s('midnightExpressway', 25, 80, 25, -2.2, -6),
    s('midnightExpressway', 25, 80, 25, 2.0, 2),
    { type: 'finish', zone: 'midnightExpressway', lead: 120, runoff: 420 },
  ],

  // Neon city, right: the neon causeway (~1,000 to the finish)
  causeway: [
    s('neonCorridor', 20, 60, 20, 2.4, 14),
    s('neonCorridor', 20, 60, 20, -2.6, -16),
    s('neonCorridor', 20, 90, 20, 0, 0),
    s('neonCorridor', 20, 60, 20, 2.2, 10),
    s('neonCorridor', 20, 60, 20, -2.0, -8),
    { type: 'finish', zone: 'neonCorridor', lead: 120, runoff: 420 },
  ],

  // Beach, right: cliff-top coast highway with a lighthouse, up to its own fork (~1,400)
  coast: [
    s('coastHighway', 30, 80, 30, 2.6, 10),
    s('coastHighway', 30, 80, 30, -2.8, -6),
    s('coastHighway', 30, 100, 30, 0, 4), // clifftop straight
    s('coastHighway', 30, 80, 30, 3.0, -8),
    s('coastHighway', 30, 80, 30, -2.4, 6),
    s('coastHighway', 30, 60, 30, 0, -4), // straight lead-in to the fork
    { type: 'fork', kind: 'shore' }, // AUTUMN ROADS or SURF COAST
  ],

  // Ruins, right: Monument Valley desert sweeping into retro starlit Mojave Neon Strip!
  desert: [
    s('desert', 30, 80, 30, 2.4, 6),
    s('desert', 30, 80, 30, -2.2, -6),
    s('desert', 30, 100, 30, 0, 2), // long empty straight
    s('mojaveStrip', 30, 85, 30, 2.6, 4),
    s('mojaveStrip', 30, 85, 30, -2.4, -4),
    s('mojaveStrip', 30, 80, 30, 2.2, 2),
    { type: 'finish', zone: 'mojaveStrip', lead: 120, runoff: 420 },
  ],

  // Coast highway, right: surf break evolving into dramatic volcanic surf atoll
  surf: [
    s('surfBeach', 30, 80, 30, -2.4, -6),
    s('surfBeach', 30, 80, 30, 2.6, 4),
    s('surfBeach', 30, 100, 30, 0, -2), // surfers' straight
    s('volcanicAtoll', 30, 85, 30, -2.6, 6),
    s('volcanicAtoll', 30, 85, 30, 2.4, -4),
    s('volcanicAtoll', 30, 80, 30, -2.2, 2),
    { type: 'finish', zone: 'volcanicAtoll', lead: 120, runoff: 420 },
  ],
};

/** Stretch curved sections into long, sweeping high-speed bends; tighter bends & harder right routes get punchier drift hairpins */
const SWEEP_LENGTH_MULT = 1.55;
const SWEEP_CURVE_SCALE = 0.82;

/**
 * Turns hand-authored bends into long, flowing high-speed sweepers suited to the faster
 * arcade pace, scaling challenge with cumulative route difficulty so every stage has
 * signature tight drift corners while hard right-hand paths pack more frequent hairpins.
 */
function sweepBends(routeId: RouteId, steps: CourseStep[]): CourseStep[] {
  const diff = cumulativeDifficulty(routeId);
  const curveScale = SWEEP_CURVE_SCALE * (1 + diff * 0.16);
  const lenMult = SWEEP_LENGTH_MULT * (1 - Math.max(0, diff) * 0.12);
  let bendIndex = 0;
  return steps.map((step): CourseStep => {
    if (step.type !== 'section' || step.curve === 0) return step;
    bendIndex++;
    // Every stage gets signature tight drift bends; harder right routes ramp frequency & sharpness
    const hairpinEvery = diff > 0.55 ? 2 : 3;
    const minSrcCurve = diff > 0.2 ? 2.4 : 2.55;
    const makeHairpin = Math.abs(step.curve) >= minSrcCurve && bendIndex % hairpinEvery === 0;
    const hairpinStrength = Math.min(3.95, 2.95 + Math.max(0, diff) * 0.95 + (diff < 0 ? diff * 0.25 : 0));
    const targetCurve = makeHairpin
      ? Math.sign(step.curve) * hairpinStrength
      : step.curve * curveScale;
    const baseEnter = Math.round(step.enter * lenMult * 1.1);
    const baseHold = Math.round(step.hold * (makeHairpin ? lenMult * 0.85 : lenMult));
    const baseLeave = Math.round(step.leave * lenMult * 1.1);
    return {
      ...step,
      enter: Math.max(makeHairpin ? 34 : 24, baseEnter),
      hold: Math.max(makeHairpin ? 55 : 40, baseHold),
      leave: Math.max(makeHairpin ? 34 : 24, baseLeave),
      curve: targetCurve,
    };
  });
}

export const COURSE: CourseLayoutSteps = Object.fromEntries(
  Object.entries(HAND_COURSE).map(([id, steps]) => [id, sweepBends(id as RouteId, steps)]),
) as CourseLayoutSteps;
