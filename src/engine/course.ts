import type { RouteId } from '../types';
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
  // ---- Shared road: start grid to the first fork (~2,900 segments) ----
  trunk: [
    s('oceanDrive', 0, 120, 0, 0, 0), // start straight
    s('oceanDrive', 40, 80, 40, 2.0, 10),
    s('oceanDrive', 40, 60, 40, -2.4, -6),
    s('palmCanopy', 30, 70, 30, 3.2, -20),
    s('palmCanopy', 30, 60, 30, -2.8, 12),
    s('palmCanopy', 30, 50, 30, 2.2, 0),
    s('neonCorridor', 20, 40, 20, -2.0, 28),
    s('neonCorridor', 20, 40, 20, 2.4, -30),
    s('neonCorridor', 20, 30, 20, -1.6, 20),
    s('neonCorridor', 20, 30, 20, 1.8, -18),
    s('sunsetPromenade', 30, 100, 30, 0, 6), // long seafront straight
    s('sunsetPromenade', 30, 60, 30, -2.6, -6),
    s('midtownStrip', 25, 60, 25, 2.2, 24),
    s('midtownStrip', 25, 60, 25, -3.0, -10),
    s('midtownStrip', 25, 50, 25, 2.6, 8),
    s('oceanDrive', 30, 80, 30, 0, -14),
    s('palmCanopy', 30, 70, 30, -3.4, 10),
    s('palmCanopy', 30, 70, 30, 3.0, -16),
    s('neonCorridor', 20, 40, 20, 2.0, 20),
    s('neonCorridor', 20, 40, 20, -2.2, -22),
    s('midtownStrip', 25, 80, 25, -1.8, 6),
    s('midtownStrip', 25, 60, 25, 0, -4), // straight lead-in to the fork
    { type: 'fork', kind: 'main' }, // FOREST or BEACH
  ],

  // ---- Left: forest, up to its own fork (~2,050 segments) ----
  forest: [
    FOREST_APPROACH,
    s('blossomHills', 35, 90, 35, -3.0, 30),
    s('blossomHills', 35, 80, 35, 2.6, -16),
    s('blossomHills', 30, 70, 30, -2.0, 20),
    s('cypressCanyon', 25, 60, 25, 3.6, -24),
    s('cypressCanyon', 25, 60, 25, -3.4, -20),
    s('cypressCanyon', 25, 50, 25, 3.0, -10),
    s('autumnRoad', 30, 90, 30, -2.4, 10),
    s('autumnRoad', 30, 80, 30, 2.8, -8),
    s('cypressCanyon', 25, 60, 25, 0, 4), // straight lead-in to the fork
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

  // Coast highway, left: inland through the autumn trees (~1,000 to the finish)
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

  // Woods, left: deeper into the mist (~1,000 to the finish)
  mist: [
    s('patterdale', 30, 80, 30, -2.8, 8),
    s('patterdale', 30, 70, 30, 2.6, -10),
    s('patterdale', 30, 100, 30, 0, 0),
    s('kirkstonePass', 30, 80, 30, -2.4, 6),
    s('kirkstonePass', 30, 80, 30, 3.0, -4),
    { type: 'finish', zone: 'kirkstonePass', lead: 120, runoff: 420 },
  ],

  // Woods, right: up onto the cypress ridge (~1,000 to the finish)
  canyon: [
    s('cypressCanyon', 25, 60, 25, 3.4, -16),
    s('cypressCanyon', 25, 60, 25, -3.2, -12),
    s('cypressCanyon', 25, 90, 25, 0, 4),
    s('cypressCanyon', 25, 60, 25, 3.0, 8),
    s('cypressCanyon', 25, 60, 25, -2.6, 6),
    { type: 'finish', zone: 'cypressCanyon', lead: 120, runoff: 420 },
  ],

  // ---- Right: beach, up to its own fork (~2,000 segments) ----
  beach: [
    COAST_APPROACH,
    s('miamiBeach', 30, 80, 30, 2.0, 4),
    s('miamiBeach', 30, 80, 30, -2.4, -6),
    s('miamiBeach', 30, 100, 30, 0, 2), // beachfront straight
    s('boardwalk', 30, 70, 30, 3.0, 6),
    s('boardwalk', 30, 70, 30, -2.8, -10),
    s('miamiBeach', 30, 90, 30, 2.6, 4),
    s('miamiBeach', 30, 90, 30, -2.8, -4),
    s('miamiBeach', 30, 60, 30, 0, 4), // straight lead-in to the fork
    { type: 'fork', kind: 'beach' }, // NEON CITY or COAST HIGHWAY
  ],

  // Beach, left: into the neon city, up to its own fork (~1,300 segments)
  neon: [
    s('neonCity', 20, 60, 20, -2.2, 12),
    s('neonCity', 20, 60, 20, 2.6, -10),
    s('neonCity', 25, 70, 25, -2.8, 8),
    s('neonCity', 25, 110, 25, 0, 0), // neon boulevard straight
    s('neonCity', 20, 60, 20, 2.4, 20), // over the causeway
    s('neonCity', 20, 60, 20, -2.2, -22),
    s('neonCity', 25, 60, 25, 0, 2), // straight lead-in to the fork
    { type: 'fork', kind: 'neon' }, // DOWNTOWN or NEON CAUSEWAY
  ],

  // Neon city, left: downtown (~1,000 to the finish)
  downtown: [
    s('midtownStrip', 25, 70, 25, 3.0, 6),
    s('midtownStrip', 25, 70, 25, -2.6, -6),
    s('midtownStrip', 25, 100, 25, 0, 0),
    s('midtownStrip', 25, 80, 25, 2.2, 4),
    s('midtownStrip', 25, 80, 25, -2.0, -2),
    { type: 'finish', zone: 'midtownStrip', lead: 120, runoff: 420 },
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

  // Ruins, right: out of the ruins into the desert (~1,000 to the finish)
  desert: [
    s('desert', 30, 80, 30, 2.4, 6),
    s('desert', 30, 80, 30, -2.2, -6),
    s('desert', 30, 120, 30, 0, 2), // long empty straight
    s('desert', 30, 80, 30, 3.0, 4),
    s('desert', 30, 80, 30, -2.8, -4),
    { type: 'finish', zone: 'desert', lead: 120, runoff: 420 },
  ],

  // Coast highway, right: down to the surf (~1,000 to the finish)
  surf: [
    s('surfBeach', 30, 80, 30, -2.4, -6),
    s('surfBeach', 30, 80, 30, 2.6, 4),
    s('surfBeach', 30, 120, 30, 0, -2), // surfers' straight
    s('miamiBeach', 30, 80, 30, -2.8, 2),
    s('surfBeach', 30, 80, 30, 2.2, -2),
    { type: 'finish', zone: 'surfBeach', lead: 120, runoff: 420 },
  ],
};

/** Bends at least this sharp become hairpins */
const HAIRPIN_FROM = 3.0;
/** How much sharper they get. The turn angle stays the same, so the bend gets shorter. */
const HAIRPIN_TIGHTEN = 1.8;

/**
 * Turns the sharpest bends into hairpins: the same turn in a shorter, tighter curve, then a
 * straight for the rest of the section, so every road keeps its length and direction.
 */
function tightenSharpBends(steps: CourseStep[]): CourseStep[] {
  return steps.flatMap((step): CourseStep[] => {
    if (step.type !== 'section' || Math.abs(step.curve) < HAIRPIN_FROM) return [step];
    const length = step.enter + step.hold + step.leave;
    const enter = Math.round(step.enter / HAIRPIN_TIGHTEN);
    const leave = Math.round(step.leave / HAIRPIN_TIGHTEN);
    const hold = Math.round(step.hold / HAIRPIN_TIGHTEN);
    const rest = length - enter - hold - leave;
    return [
      { ...step, enter, hold, leave, curve: step.curve * HAIRPIN_TIGHTEN },
      ...(rest > 0 ? [s(step.zone, 0, rest, 0, 0, 0)] : []),
    ];
  });
}

export const COURSE: CourseLayoutSteps = Object.fromEntries(
  Object.entries(HAND_COURSE).map(([id, steps]) => [id, tightenSharpBends(steps)]),
) as CourseLayoutSteps;
