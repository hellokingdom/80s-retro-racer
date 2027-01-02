import type { BackdropId } from '../assets/backdrops';
import type { RouteId } from '../types';
import type { SectionStep } from './course';
import type { Medal } from './par';
import type { ZoneId } from './track';

export type ArcadeCourseId =
  | 'miamiSunrise'
  | 'pacificSwell'
  | 'amalfiGrand'
  | 'goldenAutumn'
  | 'pharaohsRun'
  | 'alpineSummit'
  | 'mojaveNeon'
  | 'midnightExpress'
  | 'alpineCliffs';

export interface ArcadeCourseAct {
  zone: ZoneId;
  /** Short HUD & itinerary label for this stage */
  title: string;
  steps: SectionStep[];
}

export interface ArcadeCourseDef {
  id: ArcadeCourseId;
  name: string;
  subtitle: string;
  /** 1..5 arcade difficulty rating */
  stars: 1 | 2 | 3 | 4 | 5;
  difficultyLabel: 'NOVICE' | 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT' | 'MASTER';
  /** Normalized difficulty in [-0.7, +1.0] driving hairpin sharpness, traffic pace & timer slack */
  difficulty: number;
  /** Hero backdrop shown on the Course Select postcard */
  backdrop: BackdropId;
  /** Accent hex colour for course badges, card frames & results */
  accent: string;
  /** Sky palette swatch [top, mid, horizon] for the Course Select animated preview */
  previewSky: readonly [string, string, string];
  /** Ground verge swatch [light, dark] for the Course Select animated preview road */
  previewGround: readonly [string, string];
  /** Lighting arc [start, end] across the full course (0 = day, 0.5 = sunset, 1 = midnight) */
  lightingArc: readonly [number, number];
  /** Traffic vehicle flavour profile from BIOME_VEHICLE_WEIGHTS */
  trafficProfile: RouteId;
  /** Three curated biome acts separated by 2 physical checkpoint gates */
  acts: readonly [ArcadeCourseAct, ArcadeCourseAct, ArcadeCourseAct];
}

export interface CourseRecord {
  bestTime: number;
  medal: Medal | null;
}

const s = (
  zone: ZoneId,
  enter: number,
  hold: number,
  leave: number,
  curve: number,
  hill: number,
): SectionStep => ({ type: 'section', zone, enter, hold, leave, curve, hill });

/**
 * Nine curated single-path arcade courses showcasing every biome, landmark, and parallax
 * horizon vista in the game — from sunny South Beach cruises to rain-slicked midnight blitzes.
 */
export const ARCADE_COURSES: readonly ArcadeCourseDef[] = [
  {
    id: 'miamiSunrise',
    name: 'MIAMI SUNRISE',
    subtitle: 'SOUTH BEACH TO BOARDWALK',
    stars: 1,
    difficultyLabel: 'NOVICE',
    difficulty: -0.65,
    backdrop: 'miami',
    accent: '#2cf6ff',
    previewSky: ['#2685e6', '#69c2ff', '#ffd6a8'],
    previewGround: ['#26757a', '#f5d996'],
    lightingArc: [0.0, 0.16],
    trafficProfile: 'beach',
    acts: [
      {
        zone: 'oceanDrive',
        title: 'OCEAN DRIVE',
        steps: [
          s('oceanDrive', 40, 110, 40, 1.5, 6),
          s('oceanDrive', 40, 95, 40, -1.7, -4),
          s('oceanDrive', 35, 110, 35, 1.8, -6),
          s('oceanDrive', 35, 100, 35, -1.6, 6),
          s('sunsetPromenade', 35, 120, 35, 0, 4),
          s('sunsetPromenade', 40, 100, 40, 1.9, -4),
        ],
      },
      {
        zone: 'miamiBeach',
        title: 'MIAMI BEACH',
        steps: [
          s('miamiBeach', 40, 115, 40, -1.8, 4),
          s('miamiBeach', 40, 105, 40, 2.0, -6),
          s('miamiBeach', 35, 130, 35, 0, 2),
          s('miamiBeach', 40, 110, 40, -2.1, 6),
          s('miamiBeach', 40, 100, 40, 1.9, -4),
          s('miamiBeach', 35, 95, 35, -1.5, 2),
        ],
      },
      {
        zone: 'boardwalk',
        title: 'BOARDWALK',
        steps: [
          s('boardwalk', 40, 110, 40, 2.1, -6),
          s('boardwalk', 40, 110, 40, -2.3, 6),
          s('boardwalk', 35, 125, 35, 0, -2),
          s('boardwalk', 40, 105, 40, 2.4, 4),
          s('boardwalk', 40, 100, 40, -2.0, -4),
        ],
      },
    ],
  },

  {
    id: 'pacificSwell',
    name: 'PACIFIC SWELL',
    subtitle: 'CLIFFSIDE TO VOLCANIC ATOLL',
    stars: 2,
    difficultyLabel: 'EASY',
    difficulty: -0.25,
    backdrop: 'volcanic',
    accent: '#ff8a3a',
    previewSky: ['#2b6cc4', '#ff9468', '#ffe08a'],
    previewGround: ['#85ad55', '#b39472'],
    lightingArc: [0.08, 0.44],
    trafficProfile: 'surf',
    acts: [
      {
        zone: 'coastHighway',
        title: 'COAST HIGHWAY',
        steps: [
          s('coastHighway', 40, 110, 40, 2.0, 10),
          s('coastHighway', 40, 100, 40, -2.3, -8),
          s('coastHighway', 35, 120, 35, 0, 6),
          s('coastHighway', 40, 105, 40, 2.5, -10),
          s('coastHighway', 40, 100, 40, -2.1, 6),
          s('coastHighway', 35, 90, 35, 1.8, -4),
        ],
      },
      {
        zone: 'surfBeach',
        title: 'SURF COAST',
        steps: [
          s('surfBeach', 40, 105, 40, -2.3, -6),
          s('surfBeach', 40, 110, 40, 2.6, 6),
          s('surfBeach', 35, 120, 35, 0, -4),
          s('surfBeach', 40, 100, 40, -2.7, 8),
          s('surfBeach', 40, 105, 40, 2.3, -6),
          s('surfBeach', 35, 90, 35, -1.9, 4),
        ],
      },
      {
        zone: 'volcanicAtoll',
        title: 'VOLCANIC ATOLL',
        steps: [
          s('volcanicAtoll', 40, 100, 40, 2.8, 10),
          s('volcanicAtoll', 40, 105, 40, -2.9, -8),
          s('volcanicAtoll', 35, 115, 35, 0, 4),
          s('volcanicAtoll', 40, 100, 40, 3.0, -6),
          s('volcanicAtoll', 40, 95, 40, -2.4, 4),
        ],
      },
    ],
  },

  {
    id: 'amalfiGrand',
    name: 'AMALFI GRAND TOUR',
    subtitle: 'MEDITERRANEAN CLIFFS & RIDGE',
    stars: 2,
    difficultyLabel: 'MEDIUM',
    difficulty: 0.05,
    backdrop: 'amalfi',
    accent: '#9fe870',
    previewSky: ['#2d7ee6', '#82d2ff', '#ffe8be'],
    previewGround: ['#91ad5e', '#1d634f'],
    lightingArc: [0.1, 0.38],
    trafficProfile: 'canyon',
    acts: [
      {
        zone: 'amalfiCoast',
        title: 'AMALFI CLIFFS',
        steps: [
          s('amalfiCoast', 40, 105, 40, 2.3, 12),
          s('amalfiCoast', 40, 100, 40, -2.6, -8),
          s('amalfiCoast', 35, 110, 35, 2.8, 10),
          s('amalfiCoast', 35, 115, 35, 0, -6),
          s('amalfiCoast', 40, 100, 40, -2.5, 8),
          s('amalfiCoast', 35, 95, 35, 2.2, -4),
        ],
      },
      {
        zone: 'cypressCanyon',
        title: 'CYPRESS RIDGE',
        steps: [
          s('cypressCanyon', 38, 100, 38, -2.9, 14),
          s('cypressCanyon', 38, 100, 38, 3.1, -12),
          s('cypressCanyon', 35, 95, 35, -2.7, 10),
          s('cypressCanyon', 35, 110, 35, 0, -4),
          s('cypressCanyon', 38, 100, 38, 3.2, -10),
          s('cypressCanyon', 38, 95, 38, -2.6, 8),
        ],
      },
      {
        zone: 'amalfiCoast',
        title: 'RIVIERA DESCENT',
        steps: [
          s('amalfiCoast', 38, 105, 38, 2.8, -14),
          s('amalfiCoast', 38, 100, 38, -3.1, -10),
          s('amalfiCoast', 35, 110, 35, 0, -6),
          s('amalfiCoast', 38, 100, 38, 2.9, 6),
          s('amalfiCoast', 38, 95, 38, -2.4, -4),
        ],
      },
    ],
  },

  {
    id: 'goldenAutumn',
    name: 'GOLDEN AUTUMN',
    subtitle: 'BLOSSOMS TO HARVEST VALLEY',
    stars: 3,
    difficultyLabel: 'MEDIUM',
    difficulty: 0.2,
    backdrop: 'autumn',
    accent: '#ffb347',
    previewSky: ['#4b5499', '#e88b5a', '#ffd27d'],
    previewGround: ['#247a52', '#7c552a'],
    lightingArc: [0.14, 0.48],
    trafficProfile: 'autumn',
    acts: [
      {
        zone: 'blossomHills',
        title: 'BLOSSOM HILLS',
        steps: [
          s('blossomHills', 40, 100, 40, -2.4, 18),
          s('blossomHills', 40, 100, 40, 2.7, -14),
          s('blossomHills', 35, 105, 35, -2.5, 14),
          s('blossomHills', 35, 110, 35, 3.0, -16),
          s('blossomHills', 35, 100, 35, -2.4, 8),
          s('blossomHills', 35, 95, 35, 2.2, -6),
        ],
      },
      {
        zone: 'deepForest',
        title: 'DEEP FOREST',
        steps: [
          s('deepForest', 38, 95, 38, 3.1, 12),
          s('deepForest', 38, 100, 38, -3.3, -10),
          s('deepForest', 35, 120, 35, 0, 4),
          s('deepForest', 38, 95, 38, 2.9, -8),
          s('deepForest', 38, 100, 38, -3.2, 10),
          s('deepForest', 35, 90, 35, 2.5, -6),
        ],
      },
      {
        zone: 'autumnRoad',
        title: 'AUTUMN ROADS',
        steps: [
          s('autumnRoad', 38, 105, 38, -2.8, 10),
          s('autumnRoad', 38, 100, 38, 3.2, -10),
          s('autumnRoad', 35, 120, 35, 0, 2),
          s('autumnRoad', 38, 100, 38, -3.3, 8),
          s('autumnRoad', 38, 95, 38, 2.7, -4),
        ],
      },
    ],
  },

  {
    id: 'pharaohsRun',
    name: "PHARAOH'S RUN",
    subtitle: 'RUINS TO VALLEY OF KINGS',
    stars: 3,
    difficultyLabel: 'HARD',
    difficulty: 0.4,
    backdrop: 'egypt',
    accent: '#ffe27a',
    previewSky: ['#5d3c85', '#e6784e', '#ffcf70'],
    previewGround: ['#6e7d40', '#edb464'],
    lightingArc: [0.22, 0.62],
    trafficProfile: 'temple',
    acts: [
      {
        zone: 'ancientRuins',
        title: 'ANCIENT RUINS',
        steps: [
          s('ancientRuins', 38, 100, 38, -2.8, 10),
          s('ancientRuins', 38, 100, 38, 3.2, -10),
          s('ancientRuins', 35, 95, 35, -3.4, 12),
          s('ancientRuins', 35, 115, 35, 0, 0),
          s('ancientRuins', 38, 95, 38, 3.4, -12),
          s('ancientRuins', 38, 95, 38, -2.9, 8),
        ],
      },
      {
        zone: 'egyptValley',
        title: 'VALLEY OF KINGS',
        steps: [
          s('egyptValley', 38, 100, 38, 3.0, -8),
          s('egyptValley', 38, 95, 38, -3.3, 8),
          s('egyptValley', 35, 120, 35, 0, 0),
          s('egyptValley', 38, 100, 38, 3.5, -8),
          s('egyptValley', 38, 95, 38, -3.0, 6),
          s('egyptValley', 35, 90, 35, 2.7, -4),
        ],
      },
      {
        zone: 'desert',
        title: 'SUNSET SANDS',
        steps: [
          s('desert', 38, 100, 38, -3.2, 8),
          s('desert', 38, 100, 38, 3.4, -8),
          s('desert', 35, 115, 35, 0, 4),
          s('desert', 38, 95, 38, -3.5, -6),
          s('desert', 38, 95, 38, 2.9, 4),
        ],
      },
    ],
  },

  {
    id: 'alpineSummit',
    name: 'ALPINE SUMMIT',
    subtitle: 'LAKELAND TO SNOW PASS',
    stars: 4,
    difficultyLabel: 'HARD',
    difficulty: 0.6,
    backdrop: 'alpine',
    accent: '#9be7ff',
    previewSky: ['#2d5699', '#7db6eb', '#ffd0d8'],
    previewGround: ['#4a8040', '#e8f3fc'],
    lightingArc: [0.18, 0.5],
    trafficProfile: 'mist',
    acts: [
      {
        zone: 'patterdale',
        title: 'PATTERDALE',
        steps: [
          s('patterdale', 38, 100, 38, -2.9, 10),
          s('patterdale', 38, 95, 38, 3.2, -8),
          s('patterdale', 35, 110, 35, -3.3, 12),
          s('patterdale', 35, 100, 35, 2.9, -6),
          s('patterdale', 38, 95, 38, -3.4, 10),
          s('patterdale', 35, 90, 35, 2.6, 8),
        ],
      },
      {
        zone: 'kirkstonePass',
        title: 'KIRKSTONE PASS',
        steps: [
          s('kirkstonePass', 38, 100, 38, -3.2, 18),
          s('kirkstonePass', 38, 95, 38, 3.6, 14),
          s('kirkstonePass', 35, 100, 35, -3.5, 14),
          s('kirkstonePass', 35, 105, 35, 0, 10),
          s('kirkstonePass', 38, 95, 38, 3.7, 12),
          s('kirkstonePass', 35, 90, 35, -3.1, 8),
        ],
      },
      {
        zone: 'alpinePass',
        title: 'ALPINE SNOW PASS',
        steps: [
          s('alpinePass', 38, 100, 38, 3.5, 10),
          s('alpinePass', 38, 95, 38, -3.7, -8),
          s('alpinePass', 35, 110, 35, 0, 6),
          s('alpinePass', 38, 95, 38, 3.8, -10),
          s('alpinePass', 38, 90, 38, -3.3, 4),
        ],
      },
    ],
  },

  {
    id: 'mojaveNeon',
    name: 'MOJAVE NEON',
    subtitle: 'RED ROCK TO VEGAS STRIP',
    stars: 4,
    difficultyLabel: 'EXPERT',
    difficulty: 0.78,
    backdrop: 'mojave',
    accent: '#ff5fb0',
    previewSky: ['#261447', '#a63675', '#ff9955'],
    previewGround: ['#e69f52', '#7a4d66'],
    lightingArc: [0.24, 0.88],
    trafficProfile: 'desert',
    acts: [
      {
        zone: 'desert',
        title: 'MONUMENT VALLEY',
        steps: [
          s('desert', 36, 95, 36, 3.2, 8),
          s('desert', 36, 95, 36, -3.5, -8),
          s('desert', 34, 110, 34, 0, 4),
          s('desert', 36, 95, 36, 3.6, -6),
          s('desert', 36, 95, 36, -3.4, 8),
          s('desert', 34, 90, 34, 3.1, -6),
        ],
      },
      {
        zone: 'mojaveStrip',
        title: 'MOJAVE HIGHWAY',
        steps: [
          s('mojaveStrip', 36, 95, 36, -3.6, 6),
          s('mojaveStrip', 36, 95, 36, 3.7, -6),
          s('mojaveStrip', 34, 105, 34, 0, 2),
          s('mojaveStrip', 36, 90, 36, -3.8, 6),
          s('mojaveStrip', 36, 95, 36, 3.5, -6),
          s('mojaveStrip', 34, 90, 34, -3.3, 4),
        ],
      },
      {
        zone: 'mojaveStrip',
        title: 'VEGAS STRIP',
        steps: [
          s('mojaveStrip', 36, 95, 36, 3.8, 4),
          s('mojaveStrip', 36, 90, 36, -3.9, -4),
          s('mojaveStrip', 34, 110, 34, 0, 2),
          s('mojaveStrip', 36, 90, 36, 3.8, -4),
          s('mojaveStrip', 36, 90, 36, -3.4, 2),
        ],
      },
    ],
  },

  {
    id: 'midnightExpress',
    name: 'MIDNIGHT EXPRESS',
    subtitle: 'NEON CITY TO CAUSEWAY BLITZ',
    stars: 5,
    difficultyLabel: 'MASTER',
    difficulty: 1.0,
    backdrop: 'expressway',
    accent: '#ff2a85',
    previewSky: ['#0b0820', '#2b1354', '#ff2a85'],
    previewGround: ['#231b45', '#1c4f69'],
    lightingArc: [0.72, 1.0],
    trafficProfile: 'downtown',
    acts: [
      {
        zone: 'midtownStrip',
        title: 'MIDTOWN STRIP',
        steps: [
          s('midtownStrip', 34, 90, 34, -3.4, 14),
          s('midtownStrip', 34, 90, 34, 3.7, -12),
          s('midtownStrip', 32, 100, 32, -3.8, 10),
          s('midtownStrip', 32, 105, 32, 0, -4),
          s('midtownStrip', 34, 90, 34, 3.9, 14),
          s('midtownStrip', 34, 90, 34, -3.6, -12),
        ],
      },
      {
        zone: 'neonCity',
        title: 'NEON CITY CORE',
        steps: [
          s('neonCity', 34, 90, 34, 3.8, 8),
          s('neonCity', 34, 90, 34, -3.9, -8),
          s('neonCity', 32, 100, 32, 0, 0),
          s('midnightExpressway', 34, 90, 34, 3.9, 10),
          s('midnightExpressway', 34, 90, 34, -4.0, -8),
          s('midnightExpressway', 32, 90, 32, 3.5, 4),
        ],
      },
      {
        zone: 'neonCorridor',
        title: 'NEON CAUSEWAY',
        steps: [
          s('neonCorridor', 34, 90, 34, -3.9, 14),
          s('neonCorridor', 34, 90, 34, 4.0, -14),
          s('neonCorridor', 32, 100, 32, 0, 0),
          s('neonCorridor', 34, 88, 34, -4.0, 12),
          s('neonCorridor', 34, 88, 34, 3.7, -10),
        ],
      },
    ],
  },

  {
    id: 'alpineCliffs',
    name: 'CLIFFHANGER',
    subtitle: 'ROCK WALL, STEEL RAIL, LONG DROP',
    stars: 4,
    difficultyLabel: 'HARD',
    difficulty: 0.55,
    backdrop: 'cliffs',
    accent: '#ffd27a',
    previewSky: ['#1f55c4', '#7cc6f4', '#fff0cf'],
    previewGround: ['#6f9a4e', '#587f42'],
    lightingArc: [0.06, 0.46],
    trafficProfile: 'mist',
    acts: [
      {
        zone: 'alpineCliffs',
        title: 'EAGLE WALL',
        steps: [
          s('alpineCliffs', 38, 105, 38, 2.9, 10),
          s('alpineCliffs', 38, 95, 38, -2.7, -8),
          s('alpineCliffs', 35, 110, 35, 0, 8),
          s('alpineCliffs', 38, 100, 38, 3.3, -6),
          s('alpineCliffs', 35, 95, 35, -3, 8),
        ],
      },
      {
        zone: 'alpineBalcony',
        title: 'THE BALCONY',
        steps: [
          s('alpineBalcony', 38, 100, 38, -3.2, 12),
          s('alpineBalcony', 38, 95, 38, 3, -10),
          s('alpineBalcony', 35, 105, 35, -3.5, 12),
          s('alpineBalcony', 35, 105, 35, 0, -6),
          s('alpineBalcony', 38, 95, 38, 3.3, 8),
        ],
      },
      {
        zone: 'alpineCliffs',
        title: 'DEVIL\'S ELBOW',
        steps: [
          s('alpineCliffs', 38, 100, 38, 3.6, 12),
          s('alpineCliffs', 38, 95, 38, -3.4, -10),
          s('alpineCliffs', 35, 100, 35, 3.7, 10),
          s('alpineCliffs', 35, 105, 35, 0, -8),
          s('alpineCliffs', 38, 95, 38, -3.6, 8),
        ],
      },
    ],
  },
];

export function courseById(id: string | null | undefined): ArcadeCourseDef {
  return ARCADE_COURSES.find((c) => c.id === id) ?? ARCADE_COURSES[0];
}

/** Target segment count per act by course star rating (~40s–55s per act at 138 seg/s) */
const ACT_SEGMENTS_BY_STARS: Record<ArcadeCourseDef['stars'], number> = {
  1: 5400, // ~2:00 total across 3 acts
  2: 6000, // ~2:12 total
  3: 6600, // ~2:25 total
  4: 7100, // ~2:36 total
  5: 7600, // ~2:48 total
};

/** Deterministic PRNG from a string seed (FNV-1a -> mulberry32) so every course is identical every run */
function seededRand(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Terrain-matched vertical undulation multiplier for each arcade course */
const COURSE_HILL_PROFILE: Record<ArcadeCourseId, { min: number; range: number; heightLimit: number }> = {
  miamiSunrise:    { min: 22, range: 24, heightLimit: 75 },
  pacificSwell:    { min: 28, range: 30, heightLimit: 92 },
  amalfiGrand:     { min: 34, range: 34, heightLimit: 110 },
  goldenAutumn:    { min: 30, range: 30, heightLimit: 96 },
  pharaohsRun:     { min: 28, range: 30, heightLimit: 94 },
  alpineSummit:    { min: 36, range: 36, heightLimit: 118 },
  mojaveNeon:      { min: 26, range: 28, heightLimit: 88 },
  midnightExpress: { min: 30, range: 32, heightLimit: 100 },
  alpineCliffs:    { min: 20, range: 22, heightLimit: 50 },
};

/**
 * Expands an act's authored motif sections into a full-length, sweeping 40–55 second arcade stage
 * (~5,400–7,600 segments) with dramatic roller-coaster crests & drops, long readable curves,
 * high-speed straights, and difficulty-scaled drift hairpins. Deterministic per course + act.
 */
export function expandArcadeActSteps(course: ArcadeCourseDef, actIndex: number): SectionStep[] {
  const act = course.acts[actIndex];
  const targetSegs = ACT_SEGMENTS_BY_STARS[course.stars];
  const rand = seededRand(`${course.id}:act${actIndex}`);
  const diff = course.difficulty; // -0.65 .. +1.0
  const normDiff = Math.max(0, Math.min(1, (diff + 0.65) / 1.65));
  const hillProf = COURSE_HILL_PROFILE[course.id];

  const out: SectionStep[] = [];
  let total = 0;
  let stepIdx = 0;
  let lastSign = rand() < 0.5 ? 1 : -1;
  let hillSign = actIndex % 2 === 0 ? 1 : -1;
  let height = 0;

  while (total < targetSegs) {
    const motif = act.steps[stepIdx % act.steps.length];
    const pass = Math.floor(stepIdx / act.steps.length);
    stepIdx += 1;

    // Mix sweeping high-speed bends with punchier roller-coaster undulation waves (~210–370 segs)
    const punchyWave = stepIdx % 3 === 0;
    const lenScale = punchyWave ? 1.15 + rand() * 0.35 : 1.45 + rand() * 0.48;
    const enter = Math.round(motif.enter * lenScale);
    const hold = Math.round(motif.hold * (punchyWave ? 1.15 + rand() * 0.4 : 1.45 + rand() * 0.55));
    const leave = Math.round(motif.leave * lenScale);

    // Every ~5th section gets a fast undulating straight (roller-coaster crests!)
    const isStraight = motif.curve === 0 || (pass > 0 && stepIdx % 5 === 0 && rand() < 0.55);
    let curve = 0;
    if (!isStraight) {
      // Alternate left/right cleanly with occasional S-bend double-apexes on harder courses
      const sameDir = normDiff > 0.45 && rand() < 0.18;
      const sign = sameDir ? lastSign : -lastSign;
      lastSign = sign;

      // Occasional signature drift hairpin (ramps up with course star rating & act progression)
      const hairpinChance = 0.12 + normDiff * 0.24 + actIndex * 0.04;
      const isHairpin = Math.abs(motif.curve) >= 2.1 && rand() < hairpinChance;
      if (isHairpin) {
        curve = sign * (3.0 + normDiff * 0.95 + rand() * 0.15);
      } else {
        const baseMag = Math.abs(motif.curve) * (0.78 + rand() * 0.28);
        curve = sign * Math.min(2.85, Math.max(0.85, baseMag));
      }
    }

    // Pronounced OutRun roller-coaster undulation: strong alternating climbs & plunging drops
    hillSign = rand() < 0.84 ? -hillSign : hillSign;
    const secLen = enter + hold + leave;
    // Scale vertical delta with section length so long sweepers still have dramatic crest/drop pitch!
    const lenFactor = Math.max(0.85, Math.min(1.45, secLen / 245));
    const rawHill = (hillProf.min + rand() * hillProf.range) * lenFactor * (punchyWave ? 1.12 : 1.0);
    let hill = hillSign * rawHill;
    if (Math.abs(height + hill) > hillProf.heightLimit) {
      hillSign = height > 0 ? -1 : 1;
      hill = hillSign * rawHill;
    }
    hill = Math.round(hill);
    height += hill;

    out.push({
      type: 'section',
      zone: motif.zone,
      enter,
      hold,
      leave,
      curve: Math.round(curve * 100) / 100,
      hill,
    });
    total += secLen;
  }

  return out;
}

/** Total expanded segment count of a curated arcade course (from start line to finish line) */
export function arcadeCourseSegments(course: ArcadeCourseDef): number {
  let segs = 140 - 30 + 120; // start straight after line + finish lead
  for (let a = 0; a < course.acts.length; a++) {
    for (const step of expandArcadeActSteps(course, a)) {
      segs += step.enter + step.hold + step.leave;
    }
    if (a < course.acts.length - 1) segs += 90; // pre-checkpoint straight
  }
  return segs;
}

/** Real-world length of a curated arcade course in km (matching courseGen.ts speed scale) */
export function arcadeCourseKm(course: ArcadeCourseDef): number {
  const metresPerSegment = 320 / 3.6 / 158;
  return Math.round(((arcadeCourseSegments(course) * metresPerSegment) / 1000) * 10) / 10;
}

const RECORDS_STORAGE_KEY = 'beatRacer.courseRecords';
const MEDAL_RANK: Record<Medal, number> = { bronze: 1, silver: 2, gold: 3 };

export function loadCourseRecords(): Partial<Record<ArcadeCourseId, CourseRecord>> {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Record<ArcadeCourseId, CourseRecord>>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Saves a finished course run if it improves either the best time or best medal.
 * Returns `true` if the player set a brand-new best time!
 */
export function saveCourseRecord(
  id: ArcadeCourseId,
  time: number,
  medal: Medal | null,
): boolean {
  const records = loadCourseRecords();
  const prev = records[id];
  const isNewBest = !prev || time < prev.bestTime;
  const bestTime = prev ? Math.min(prev.bestTime, time) : time;
  const bestMedal =
    medal && (!prev?.medal || MEDAL_RANK[medal] > MEDAL_RANK[prev.medal])
      ? medal
      : (prev?.medal ?? null);
  records[id] = { bestTime, medal: bestMedal };
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Storage unavailable
  }
  return isNewBest;
}

/** Which medal rules the saved medals were given under; raise it when they change */
const MEDAL_RULES_KEY = 'beatRacer.medalRules';
const MEDAL_RULES = '2';

/** Grades every saved best time again with `medalOf`, if the medal rules have changed since */
export function regradeCourseRecords(medalOf: (id: ArcadeCourseId, time: number) => Medal | null): void {
  try {
    if (localStorage.getItem(MEDAL_RULES_KEY) === MEDAL_RULES) return;
    const records = loadCourseRecords();
    for (const { id } of ARCADE_COURSES) {
      const rec = records[id];
      if (rec) rec.medal = medalOf(id, rec.bestTime);
    }
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
    localStorage.setItem(MEDAL_RULES_KEY, MEDAL_RULES);
  } catch {
    // Storage unavailable
  }
}
