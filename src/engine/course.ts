import type { ZoneId } from './track';

/**
 * The course, written out by hand. Edit this file to change the layout.
 *
 *   START -> trunk (Ocean Drive ... Midtown) -> THE FORK
 *                                               |-- left:  Forest Road -> forest biomes -> FINISH
 *                                               '-- right: Coast Road  -> beach biomes  -> FINISH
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
}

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

export const COURSE: { trunk: CourseStep[]; forest: CourseStep[]; beach: CourseStep[] } = {
  // ---- Shared road: start grid to the fork (~2,900 segments) ----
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
    { type: 'fork' }, // 450 segments: one road splits into two, with signs
  ],

  // ---- Left branch: forest (~4,460 segments to the finish) ----
  forest: [
    {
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
    },
    s('blossomHills', 35, 90, 35, -3.0, 30),
    s('blossomHills', 35, 80, 35, 2.6, -16),
    s('blossomHills', 30, 70, 30, -2.0, 20),
    s('blossomHills', 30, 100, 30, 0, -8), // flowering straight
    s('cypressCanyon', 25, 60, 25, 3.6, -24),
    s('cypressCanyon', 25, 60, 25, -3.4, -20),
    s('cypressCanyon', 25, 50, 25, 3.0, -10),
    s('cypressCanyon', 25, 50, 25, -3.2, 6),
    s('deepForest', 30, 70, 30, 3.0, 12),
    s('deepForest', 30, 80, 30, -3.4, -10),
    s('deepForest', 30, 70, 30, 2.8, 8),
    s('deepForest', 30, 120, 30, 0, 0), // misty straight
    s('deepForest', 30, 90, 30, 2.6, -8),
    s('deepForest', 30, 90, 30, -3.0, 8),
    s('cypressCanyon', 25, 70, 25, 3.4, -14),
    s('cypressCanyon', 25, 70, 25, -3.0, 10),
    s('blossomHills', 35, 90, 35, 2.4, 12),
    s('blossomHills', 35, 90, 35, -2.6, -6),
    s('deepForest', 30, 70, 30, -2.6, 14),
    s('deepForest', 30, 70, 30, 2.4, -14),
    s('blossomHills', 35, 80, 35, -2.2, 10),
    s('blossomHills', 35, 80, 35, 2.8, -8),
    s('cypressCanyon', 25, 60, 25, -3.6, -18),
    s('cypressCanyon', 25, 60, 25, 3.2, -16),
    s('cypressCanyon', 25, 50, 25, -2.4, 12),
    s('deepForest', 30, 80, 30, -2.8, 10),
    s('deepForest', 30, 80, 30, 3.0, -6),
    s('deepForest', 30, 90, 30, -2.0, 4),
    s('deepForest', 30, 80, 30, 2.2, -4),
    { type: 'finish', zone: 'deepForest', lead: 120, runoff: 420 },
  ],

  // ---- Right branch: beach (~4,280 segments to the finish) ----
  beach: [
    {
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
    },
    s('miamiBeach', 30, 80, 30, 2.0, 4),
    s('miamiBeach', 30, 80, 30, -2.4, -6),
    s('miamiBeach', 30, 100, 30, 0, 2), // beachfront straight
    s('miamiBeach', 30, 70, 30, 3.0, 6),
    s('miamiBeach', 30, 70, 30, -2.0, -4),
    s('palmCanopy', 30, 70, 30, 2.8, -10),
    s('palmCanopy', 30, 70, 30, -3.2, 8),
    s('palmCanopy', 30, 60, 30, 2.4, -6),
    s('miamiBeach', 30, 80, 30, -2.6, 4),
    s('miamiBeach', 30, 80, 30, 2.2, -2),
    s('miamiBeach', 30, 120, 30, 0, 0), // long beachfront straight
    s('miamiBeach', 30, 90, 30, 2.6, 4),
    s('miamiBeach', 30, 90, 30, -2.8, -4),
    s('sunsetPromenade', 25, 80, 25, 2.4, 6),
    s('sunsetPromenade', 25, 80, 25, -2.2, -6),
    s('palmCanopy', 30, 80, 30, 3.0, 4),
    s('palmCanopy', 30, 80, 30, -2.8, -4),
    s('sunsetPromenade', 25, 70, 25, -2.8, 8),
    s('sunsetPromenade', 25, 70, 25, 3.0, -8),
    s('miamiBeach', 30, 80, 30, 2.6, 4),
    s('miamiBeach', 30, 80, 30, -3.0, -4),
    s('palmCanopy', 30, 70, 30, -2.4, 6),
    s('palmCanopy', 30, 70, 30, 3.4, -8),
    s('miamiBeach', 30, 80, 30, -2.2, 2),
    s('miamiBeach', 30, 80, 30, 2.4, -2),
    s('miamiBeach', 30, 80, 30, -1.8, 2),
    s('miamiBeach', 30, 90, 30, 2.0, -2),
    { type: 'finish', zone: 'miamiBeach', lead: 120, runoff: 420 },
  ],
};
