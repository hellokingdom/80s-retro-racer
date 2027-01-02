import { runNow } from './slices';
import type {
  CollectibleKind,
  Route,
  RouteId,
  RoadSegment,
  RoadsideSprite,
  RoadsideSpriteKind,
  SegmentPoint,
  Track,
} from '../types';
import { AUTUMN_TREE_KINDS, FORK_SEPARATION, ROAD_HALF_WIDTH, RUMBLE_LENGTH, SEA_EDGE, SEGMENT_LENGTH, TREE_AUTUMN, TREE_SHADES } from './constants';
import { installCoastPrototype } from './coastTerrain';
import { installSea } from './sea';
import { hasLand, installSides } from './sideTerrain';
import { GATE_AT, stageGate, stageLandmark } from './routeLandmarks';
import { easeIn, easeInOut, easeOut } from './projection';
import { ALL_ROUTES, FINISH_ROUTES, ROUTE_TREE, roadDifficulty } from './route';
import { COURSE, FORK_LENGTH, START_LINE_SEGMENT } from './course';
import type { CourseStep, ForkKind } from './course';
import { installTunnels } from './tunnel';
import { installValley } from './valley';
import { expandArcadeActSteps, type ArcadeCourseDef } from './arcadeCourses';

export type ZoneId =
  | 'oceanDrive'
  | 'palmCanopy'
  | 'neonCorridor'
  | 'blossomHills'
  | 'cypressCanyon'
  | 'autumnRoad'
  | 'midtownStrip'
  | 'sunsetPromenade'
  | 'fork'
  | 'deepForest'
  | 'miamiBeach'
  | 'desert'
  | 'neonCity'
  | 'ancientRuins'
  | 'forestFork'
  | 'beachFork'
  | 'shoreFork'
  | 'ruinsFork'
  | 'woodsFork'
  | 'neonFork'
  | 'boardwalk'
  | 'coastHighway'
  | 'surfBeach'
  | 'egyptValley'
  | 'patterdale'
  | 'kirkstonePass'
  | 'alpinePass'
  | 'alpineCliffs'
  | 'alpineBalcony'
  | 'volcanicAtoll'
  | 'mojaveStrip'
  | 'amalfiCoast'
  | 'midnightExpressway';

interface ZoneStyle {
  id: ZoneId;
  name: string;
  grassLight: string;
  grassDark: string;
  /** Open sea on this side of the road */
  waterSide?: -1 | 1;
  /** How far the shoreline is from the road centre (road half-widths; default SEA_EDGE) */
  waterEdge?: number;
  /** Misty zone */
  foggy?: boolean;
}

/** Display name and ground colour of a biome, for the biome guide */
export function zoneInfo(id: ZoneId): { name: string; colour: string } {
  return { name: ZONES[id].name, colour: ZONES[id].grassLight };
}

/** Every zone id (for the asset gallery) */
export function allZoneIds(): ZoneId[] {
  return Object.keys(ZONES) as ZoneId[];
}

const ZONES: Record<ZoneId, ZoneStyle> = {
  oceanDrive: {
    id: 'oceanDrive',
    name: 'OCEAN DRIVE',
    grassLight: '#26757a',
    grassDark: '#1c5d63',
  },
  palmCanopy: {
    id: 'palmCanopy',
    name: 'PALM CANOPY',
    grassLight: '#1f755e',
    grassDark: '#175c4a',
  },
  neonCorridor: {
    id: 'neonCorridor',
    name: 'NEON CAUSEWAY',
    grassLight: '#1c4f69',
    grassDark: '#143c52',
    waterSide: 1,
    waterEdge: 2.4,
  },
  blossomHills: {
    id: 'blossomHills',
    name: 'BLOSSOM HILLS',
    grassLight: '#247a52',
    grassDark: '#1b6142',
  },
  autumnRoad: {
    id: 'autumnRoad',
    name: 'AUTUMN ROADS',
    grassLight: '#7c552a',
    grassDark: '#634320',
  },
  cypressCanyon: {
    id: 'cypressCanyon',
    name: 'CYPRESS RIDGE',
    grassLight: '#1d634f',
    grassDark: '#154d3e',
  },
  midtownStrip: {
    id: 'midtownStrip',
    name: 'MIDTOWN STRIP',
    grassLight: '#254d70',
    grassDark: '#1c3b59',
  },
  sunsetPromenade: {
    id: 'sunsetPromenade',
    name: 'SUNSET PROMENADE',
    grassLight: '#246f78',
    grassDark: '#1b5961',
  },
  fork: {
    id: 'fork',
    name: 'THE FORK',
    grassLight: '#216b56',
    grassDark: '#195444',
  },
  deepForest: {
    id: 'deepForest',
    name: 'DEEP FOREST',
    grassLight: '#144f32',
    grassDark: '#0e3c26',
    foggy: true,
  },
  miamiBeach: {
    id: 'miamiBeach',
    name: 'MIAMI BEACH',
    grassLight: '#f5d996',
    grassDark: '#e6c57e',
    waterSide: 1,
  },
  forestFork: {
    id: 'forestFork',
    name: 'FOREST FORK',
    grassLight: '#336e42',
    grassDark: '#285934',
  },
  beachFork: {
    id: 'beachFork',
    name: 'COAST FORK',
    grassLight: '#edd08c',
    grassDark: '#debd78',
    waterSide: 1,
  },
  shoreFork: {
    id: 'shoreFork',
    name: 'SHORE FORK',
    grassLight: '#e6c482',
    grassDark: '#d6b26f',
    waterSide: 1,
  },
  ruinsFork: {
    id: 'ruinsFork',
    name: 'RUINS FORK',
    grassLight: '#6e7d40',
    grassDark: '#5c6934',
  },
  woodsFork: {
    id: 'woodsFork',
    name: 'WOODS FORK',
    grassLight: '#144f32',
    grassDark: '#0e3c26',
  },
  neonFork: {
    id: 'neonFork',
    name: 'NEON FORK',
    grassLight: '#231b45',
    grassDark: '#1a1336',
  },
  boardwalk: {
    id: 'boardwalk',
    name: 'BOARDWALK',
    grassLight: '#f7dda3',
    grassDark: '#e8c88a',
    waterSide: 1,
  },
  coastHighway: {
    id: 'coastHighway',
    name: 'COAST HIGHWAY',
    grassLight: '#85ad55',
    grassDark: '#709646',
    waterSide: 1,
    waterEdge: 2.8,
  },
  surfBeach: {
    id: 'surfBeach',
    name: 'SURF COAST',
    grassLight: '#fae4ac',
    grassDark: '#ebd192',
    waterSide: 1,
  },
  desert: {
    id: 'desert',
    name: 'DESERT HIGHWAY',
    grassLight: '#e69f52',
    grassDark: '#d18a41',
  },
  patterdale: {
    id: 'patterdale',
    name: 'PATTERDALE',
    grassLight: '#4a8040',
    grassDark: '#3b6932',
    // Ullswater on the left
    waterSide: -1,
    waterEdge: 3.4,
  },
  kirkstonePass: {
    id: 'kirkstonePass',
    name: 'KIRKSTONE PASS',
    grassLight: '#687c4d',
    grassDark: '#57693f',
  },
  alpinePass: {
    id: 'alpinePass',
    name: 'ALPINE SNOW PASS',
    grassLight: '#e8f3fc',
    grassDark: '#cfe3f5',
  },
  // Cliff roads: the drop is on the right, then on the left (see valley.ts)
  alpineCliffs: {
    id: 'alpineCliffs',
    name: 'CLIFFS',
    grassLight: '#6f9a4e',
    grassDark: '#618a45',
  },
  alpineBalcony: {
    id: 'alpineBalcony',
    name: 'BALCONY',
    grassLight: '#6f9a4e',
    grassDark: '#618a45',
  },
  volcanicAtoll: {
    id: 'volcanicAtoll',
    name: 'VOLCANIC ATOLL',
    grassLight: '#b39472',
    grassDark: '#947758',
    waterSide: 1,
    waterEdge: 2.5,
  },
  mojaveStrip: {
    id: 'mojaveStrip',
    name: 'MOJAVE NEON STRIP',
    grassLight: '#7a4d66',
    grassDark: '#613a52',
  },
  amalfiCoast: {
    id: 'amalfiCoast',
    name: 'AMALFI CLIFFS',
    grassLight: '#91ad5e',
    grassDark: '#7a944d',
    waterSide: 1,
    waterEdge: 3.1,
  },
  midnightExpressway: {
    id: 'midnightExpressway',
    name: 'MIDNIGHT EXPRESSWAY',
    grassLight: '#21223d',
    grassDark: '#181930',
  },
  egyptValley: {
    id: 'egyptValley',
    name: 'VALLEY OF KINGS',
    grassLight: '#edb464',
    grassDark: '#db9f50',
  },
  neonCity: {
    id: 'neonCity',
    name: 'NEON CITY',
    grassLight: '#231b45',
    grassDark: '#1a1336',
  },
  ancientRuins: {
    id: 'ancientRuins',
    name: 'ANCIENT RUINS',
    grassLight: '#6e7d40',
    grassDark: '#5c6934',
  },
};

const hexToRgb = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const mixHex = (a: string, b: string, t: number): string => {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
/** Zones that keep their own loose tree layout (not snapped into even rows) */
const LOOSE_LAYOUT_ZONES = new Set([
  'MIAMI BEACH',
  'BOARDWALK',
  'SURF COAST',
  'VOLCANIC ATOLL',
  'COAST HIGHWAY',
  'AMALFI CLIFFS',
  'CLIFFS',
  'BALCONY',
  'THE FORK',
  'FOREST FORK',
  'COAST FORK',
  'SHORE FORK',
  'RUINS FORK',
  'WOODS FORK',
  'NEON FORK',
]);

/** Low scrub on the island between the two roads of a fork (default: dry shrub) */
const ISLAND_SCRUB: Partial<Record<ZoneId, RoadsideSpriteKind>> = {
  fork: 'bush',
  forestFork: 'bush',
  woodsFork: 'bush',
  neonFork: 'bush',
  ruinsFork: 'rubble',
};

/** Landmarks hinting at each side of a fork [left, right], from the area that road leads to */
const FORK_TASTE: Partial<Record<ZoneId, readonly [RoadsideSpriteKind[], RoadsideSpriteKind[]]>> = {
  fork: [['jacaranda', 'pine', 'birch'], ['palmLeftUpright', 'royalPalm', 'fanPalm']],
  forestFork: [['ruinColumn', 'ruinColumnBroken', 'ruinStatue'], ['pine', 'pine', 'cypress']],
  beachFork: [['neonTowerPink', 'neonTowerCyan', 'neonSignArcade'], ['umbrellaPine', 'cypress']],
  shoreFork: [['oliveTree', 'cypress', 'tuscanVilla'], ['fanPalm', 'surfboards', 'beachHutPink']],
  ruinsFork: [['lotusColumn', 'anubisShrine', 'obelisk'], ['cactus', 'joshuaTree', 'cactus']],
  woodsFork: [['birch', 'pine', 'umbrellaPine'], ['autumnMaple']],
  neonFork: [['neonTowerPink', 'neonBillTower', 'sodiumLamp'], ['royalPalm', 'streetLight', 'neonTowerCyan']],
};

/** The fork zone (ground colour, signs, scenery) for each kind of fork */
const FORK_ZONE_OF_KIND: Partial<Record<ForkKind, ZoneId>> = {
  forest: 'forestFork',
  beach: 'beachFork',
  shore: 'shoreFork',
  ruins: 'ruinsFork',
  woods: 'woodsFork',
  neon: 'neonFork',
};
/** After a fork: segments over which scenery thickens up, and how long the side facing the
 * other road stays clear (by then the roads have swept well apart) */
const ENTRY_RAMP = 640;
const ENTRY_INNER_CLEAR = 260;
/** After a fork: the sea blends from the fork into the new area over this many segments */
const ENTRY_BLEND = 600;
/** After a fork: keep both branches 100% flat until well beyond draw distance, then ease hills in slowly */
const ENTRY_HILL_FLAT = 260;
const ENTRY_HILL_EASE = 260;
/** Before a fork: ease any incoming slope flat over this many segments so intersections enter level */
const FORK_APPROACH_FLAT = 120;
/** Inside a route: ground colour cross-fades over this many segments either side of an area change */
const ZONE_BLEND = 100;
/** Sea edge far enough out to be off screen */
const FAR_SEA_EDGE = 18;
/** Props low enough to keep right from the start of a new area */
const LOW_PROPS = new Set<RoadsideSpriteKind>([
  'bush',
  'drystoneWall',
  'woodenFence',
  'herdwick',
  'bracken',
  'dryShrub',
  'rubble',
  'ruinFallenColumn',
  'ruinBrazier',
  'beachUmbrella',
  'surfboards',
  'chevronLeft',
  'chevronRight',
  'seaRock',
  'snowDrift',
  'tropicalFern',
  'terracottaWall',
  'soundBarrier',
]);

/** Music pickups: segments between notes in a row, notes per row, and gaps between rows */
const PICKUP_SPACING = 21;
const PICKUP_ROW_MIN = 4;
const PICKUP_ROW_MAX = 7;
const PICKUP_GAP_MIN = 250;
const PICKUP_GAP_MAX = 400;
/** Rows only go where the road is this straight (per-segment curve)... */
const PICKUP_MAX_CURVE = 0.65;
/** ...for this many segments either side of the row too, so rows stay clear of corners */
const PICKUP_STRAIGHT_PAD = 10;
/** Where a row doesn't fit, look again this many segments on */
const PICKUP_RETRY_STEP = 10;
/** Lane positions for rows (road half-widths from the centre) */
const PICKUP_LANE_X = 0.6;
/** Kept clear around the start and finish lines, and at the start of a branch */
const PICKUP_LINE_CLEAR = 12;
const PICKUP_BRANCH_CLEAR = 40;
const PICKUP_DOUBLE_CHANCE = 0.25;
/** Hard (right-hand) roads get rows closer together: more pickups for the harder drive */
const HARD_ROAD_PICKUP_GAP = 0.6;
const PICKUP_VINYL_CHANCE = 0.4;

/** Extra distance billboards stand back from the road (road half-widths) */
const BILLBOARD_SETBACK = 0.22;

/** The single road stays whole for this long, then splits smoothly over FORK_SPLIT_LENGTH */
const FORK_WHOLE_LENGTH = 20;
const FORK_SPLIT_LENGTH = 500;
/** The divider (crash barrels) stands where the roads are this far apart: your choice is made */
const FORK_DIVIDER_AT = 0.86;
/** Each side of a fork gets this far towards its new area's ground colour by the junction; the
 * rest fades in over ENTRY_GROUND_BLEND segments of the new road */
const FORK_VERGE_MIX = 0.5;
const ENTRY_GROUND_BLEND = 380;
/** Notes leading into each road of a fork: from this far split, this many segments apart */
const FORK_NOTES_FROM = 0.75;
const FORK_NOTE_SPACING = 42;
/** Each branch starts centred on its own fork road, then eases to the centre line. Long and
 * gentle, because this sideways shift shows on screen as a straight diagonal, not a curve. */
const BRANCH_PEEL_LENGTH = 680;
const smoothstep = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

interface ZoneSpan {
  zone: ZoneStyle;
  start: number;
  end: number;
}

function createSegmentPoint(z: number, y: number): SegmentPoint {
  return {
    world: { x: 0, y, z },
    camera: { x: 0, y: 0, z: 0 },
    screen: { x: 0, y: 0, w: 0, scale: 0 },
  };
}

// Deterministic 0..1 pseudo-random helper for natural, repeatable roadside variation
function rand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

type LakesHome = { kind: RoadsideSpriteKind; side: -1 | 1; offset: number; scale: number; variant?: number };
/** Clear ground kept around a Lakes house (segments) */
const HOME_CLEARING = 8;

/**
 * Where the houses stand in the Lakes: a village every `village` segments (0 = none), with a
 * terrace and cottages on both sides of the road, and farms on their own in between.
 */
function lakesHomes(start: number, end: number, village: number): Map<number, LakesHome> {
  const homes = new Map<number, LakesHome>();
  const add = (at: number, kind: RoadsideSpriteKind, side: -1 | 1, offset = 2.5): void => {
    if (at < end - 6) homes.set(at, { kind, side, offset, scale: 1.15, variant: Math.floor(rand(at * 3.3) * 3) });
  };
  if (village === 0) {
    // The pass: the inn, and a farm or barn now and then
    for (let i = start + 60, n = 0; i < end; i += 95, n++) {
      const side: -1 | 1 = n % 2 ? -1 : 1;
      if (n % 4 === 1) homes.set(i, { kind: 'kirkstoneInn', side, offset: 2.6, scale: 1.22 });
      else add(i, n % 4 === 3 ? 'lakesBarn' : 'lakesCottage', side, 2.6);
    }
    return homes;
  }
  for (let i = start + 50; i < end; i += village) {
    add(i, 'lakesCottage', 1);
    add(i + 14, 'lakesCottage', -1, 2.45);
    add(i + 26, 'lakesTerrace', 1, 3);
    add(i + 48, 'lakesCottage', -1, 2.45);
    add(i + 58, 'lakesCottage', 1);
    add(i + 76, 'lakesBarn', 1, 2.7);
    // On the way to the next one
    add(i + 160, 'lakesCottage', 1, 2.8);
    add(i + 235, 'lakesBarn', 1, 2.8);
  }
  return homes;
}

function nearHome(homes: Map<number, LakesHome>, at: number, side: -1 | 1): boolean {
  for (let n = -HOME_CLEARING; n <= HOME_CLEARING; n++) if (homes.get(at + n)?.side === side) return true;
  return false;
}

class TrackBuilder {
  private readonly segments: RoadSegment[] = [];
  private readonly spans: ZoneSpan[] = [];
  private readonly lineSprites: Array<{ index: number; banner: 'startBanner' | 'finishBanner' }> = [];
  private finishIndex?: number;
  private dividerIndex?: number;
  /** Which side of its parent's fork this route leaves on (0 = the trunk) */
  private entrySide: -1 | 0 | 1 = 0;
  /** Last segment of the parent's fork, to blend this route's start from */
  private entryFrom?: RoadSegment;

  constructor(
    private readonly routeId: RouteId,
    private readonly startY = 0,
  ) {}

  private lastY(): number {
    return this.segments.length === 0
      ? this.startY
      : this.segments[this.segments.length - 1].p2.world.y;
  }

  currentY(): number {
    return this.lastY();
  }

  lastSegment(): RoadSegment | undefined {
    return this.segments[this.segments.length - 1];
  }

  length(): number {
    return this.segments.length;
  }

  /** Adds a section whose hill delta lands exactly on `targetY`. */
  addSectionToY(
    zoneId: ZoneId,
    enter: number,
    hold: number,
    leave: number,
    curve: number,
    targetY: number,
  ): this {
    return this.addSection(zoneId, enter, hold, leave, curve, (targetY - this.lastY()) / SEGMENT_LENGTH);
  }

  /**
   * Long fork approach: levels any incoming hill into a flat straight, then gradually splits
   * into two diverging level roads.
   */
  addForkZone(kind: ForkKind = 'main'): this {
    // Ease any incoming hill slope to 0 over the final FORK_APPROACH_FLAT segments so you enter level
    const approachStart = Math.max(0, this.segments.length - FORK_APPROACH_FLAT);
    const approachLen = this.segments.length - approachStart;
    if (approachLen > 1) {
      let y = this.segments[approachStart].p1.world.y;
      for (let j = 0; j < approachLen; j++) {
        const seg = this.segments[approachStart + j];
        const rawDy = seg.p2.world.y - seg.p1.world.y;
        const keep = 1 - smoothstep((j + 1) / approachLen);
        seg.p1.world.y = y;
        y += rawDy * keep;
        seg.p2.world.y = y;
      }
    }

    const startIdx = this.segments.length;
    const zone: ZoneId =
      FORK_ZONE_OF_KIND[kind] ?? 'fork';
    this.addSection(zone, 0, FORK_LENGTH, 0, 0, 0);
    for (let j = 0; j < FORK_LENGTH; j++) {
      const seg = this.segments[startIdx + j];
      seg.fork = smoothstep((j - FORK_WHOLE_LENGTH) / FORK_SPLIT_LENGTH);
      // Keep the sea clear of the right-hand road as the roads split
      if (seg.waterSide) seg.waterEdge += seg.fork * FORK_SEPARATION;
      if (this.dividerIndex === undefined && seg.fork >= FORK_DIVIDER_AT) {
        this.dividerIndex = seg.index;
      }
    }
    return this;
  }

  /** Ground colours this road starts with */
  entryGround(): { light: string; dark: string } {
    return { light: this.segments[0].grassLight, dark: this.segments[0].grassDark };
  }

  /** Each side of this road's fork starts turning into the area that side leads to */
  paintForkVerges(left: { light: string; dark: string }, right: { light: string; dark: string }): void {
    const start = this.segments.length - FORK_LENGTH;
    for (let j = 0; j < FORK_LENGTH; j++) {
      const seg = this.segments[start + j];
      const t = FORK_VERGE_MIX * smoothstep(j / FORK_LENGTH);
      seg.vergeRight = { light: mixHex(seg.grassLight, right.light, t), dark: mixHex(seg.grassDark, right.dark, t) };
      seg.grassLight = mixHex(seg.grassLight, left.light, t);
      seg.grassDark = mixHex(seg.grassDark, left.dark, t);
    }
  }

  /**
   * Branch starts centred on its own fork road (`side` -1 left / +1 right), then eases in.
   * Both branches stay completely flat for ENTRY_HILL_FLAT segments (beyond draw distance so
   * forks never shift height relative to each other while visible together), then ease hills in.
   */
  peelFrom(side: -1 | 1, from?: RoadSegment): this {
    this.entrySide = side;
    this.entryFrom = from;
    // Finish the sideways ease before this road's own fork (if it has one) begins
    const forkAt = this.segments.findIndex((seg) => seg.fork > 0);
    const peel = Math.min(BRANCH_PEEL_LENGTH, forkAt > 0 ? forkAt : this.segments.length);
    for (let j = 0; j < peel; j++) {
      this.segments[j].lateral = side * FORK_SEPARATION * (1 - smoothstep(j / peel));
    }
    // Keep both branches strictly flat past the fork until committed, then gently ramp hills in
    let y = this.startY;
    for (let j = 0; j < this.segments.length; j++) {
      const seg = this.segments[j];
      const rawDy = seg.p2.world.y - seg.p1.world.y;
      const hillFactor =
        j < ENTRY_HILL_FLAT
          ? 0
          : j < ENTRY_HILL_FLAT + ENTRY_HILL_EASE
            ? smoothstep((j - ENTRY_HILL_FLAT) / ENTRY_HILL_EASE)
            : 1;
      seg.p1.world.y = y;
      y += rawDy * hillFactor;
      seg.p2.world.y = y;
    }
    return this;
  }

  /**
   * Blends the start of a branch out of its parent's fork: ground colour carries on changing
   * from the fork's verge on this side (see paintForkVerges), and the sea carries on from where it was at the fork,
   * then closes in to this area's shoreline or recedes out of sight.
   */
  private blendEntry(): void {
    const from = this.entryFrom;
    if (!from || !this.entrySide) return;
    const [light, dark] =
      this.entrySide > 0 && from.vergeRight ? [from.vergeRight.light, from.vergeRight.dark] : [from.grassLight, from.grassDark];
    for (let j = 0; j < Math.min(ENTRY_GROUND_BLEND, this.segments.length); j++) {
      const seg = this.segments[j];
      const t = smoothstep(j / ENTRY_GROUND_BLEND);
      seg.grassLight = mixHex(light, seg.grassLight, t);
      seg.grassDark = mixHex(dark, seg.grassDark, t);
    }
    // Parent sea edge, measured from this road's centre (it sits to one side of the fork's centre)
    const fromEdge = from.waterSide
      ? from.waterEdge - from.waterSide * this.entrySide * FORK_SEPARATION
      : FAR_SEA_EDGE;
    const count = Math.min(ENTRY_BLEND, this.segments.length);
    for (let j = 0; j < count; j++) {
      const seg = this.segments[j];
      const t = smoothstep(j / count);
      if (from.waterSide && !seg.waterSide) {
        seg.waterSide = from.waterSide;
        seg.waterEdge = fromEdge + (FAR_SEA_EDGE - fromEdge) * t;
      } else if (seg.waterSide && (!from.waterSide || from.waterSide === seg.waterSide)) {
        seg.waterEdge = fromEdge + (seg.waterEdge - fromEdge) * t;
      }
    }
  }

  /** Cross-fades the ground colour wherever one area hands over to the next along this road */
  private blendZoneBoundaries(): void {
    for (const span of this.spans) {
      const s = span.start;
      if (s === 0 || s >= this.segments.length) continue;
      const a = this.segments[s - 1];
      const b = this.segments[s];
      if (a.grassLight === b.grassLight && a.grassDark === b.grassDark) continue;
      const [aL, aD, bL, bD] = [a.grassLight, a.grassDark, b.grassLight, b.grassDark];
      const lo = Math.max(0, s - ZONE_BLEND);
      const hi = Math.min(this.segments.length, s + ZONE_BLEND);
      for (let j = lo; j < hi; j++) {
        const t = smoothstep((j - lo) / (hi - lo));
        this.segments[j].grassLight = mixHex(aL, bL, t);
        this.segments[j].grassDark = mixHex(aD, bD, t);
      }
    }
  }

  private addSegment(curve: number, endY: number, zone: ZoneStyle): void {
    const index = this.segments.length;
    const startY = this.lastY();
    this.segments.push({
      index,
      p1: createSegmentPoint(index * SEGMENT_LENGTH, startY),
      p2: createSegmentPoint((index + 1) * SEGMENT_LENGTH, endY),
      curve,
      clip: 0,
      isLight: Math.floor(index / RUMBLE_LENGTH) % 2 === 0,
      zoneName: zone.name,
      grassLight: zone.grassLight,
      grassDark: zone.grassDark,
      fork: 0,
      lateral: 0,
      waterSide: zone.waterSide ?? 0,
      waterEdge: zone.waterEdge ?? SEA_EDGE,
      foggy: zone.foggy ?? false,
      checker: false,
      sprites: [],
      pickups: [],
    });
  }

  /**
   * Adds a smooth geometry section belonging to a named Miami district/biome zone.
   */
  addSection(
    zoneId: ZoneId,
    enter: number,
    hold: number,
    leave: number,
    curve: number,
    hillDeltaY: number,
  ): this {
    const zone = ZONES[zoneId];
    const startIdx = this.segments.length;
    const startY = this.lastY();
    const endY = startY + hillDeltaY * SEGMENT_LENGTH;
    const total = enter + hold + leave;

    for (let n = 0; n < enter; n++) {
      const c = easeIn(0, curve, n / enter);
      const y = easeInOut(startY, endY, n / total);
      this.addSegment(c, y, zone);
    }
    for (let n = 0; n < hold; n++) {
      const y = easeInOut(startY, endY, (enter + n) / total);
      this.addSegment(curve, y, zone);
    }
    for (let n = 0; n < leave; n++) {
      const c = easeOut(curve, 0, n / leave);
      const y = easeInOut(startY, endY, (enter + hold + n) / total);
      this.addSegment(c, y, zone);
    }

    this.spans.push({
      zone,
      start: startIdx,
      end: this.segments.length,
    });
    return this;
  }

  addSprite(segmentIndex: number, sprite: RoadsideSprite): void {
    const seg = this.segments[segmentIndex];
    if (seg) {
      // Spread the building looks around so neighbours differ (the renderer wraps this to what exists)
      const pick = Math.floor(rand(segmentIndex * 3.71 + sprite.offset * 11.3) * 64);
      if (sprite.variant === undefined) {
        // Trees stay green (in shades) except in Autumn Roads, where they all turn
        sprite.variant = AUTUMN_TREE_KINDS.has(sprite.kind)
          ? seg.zoneName === ZONES.autumnRoad.name
            ? TREE_SHADES + (pick % TREE_AUTUMN)
            : pick % TREE_SHADES
          : pick;
      }
      seg.sprites.push(sprite);
    }
  }

  /**
   * Places a tight, intentional row of advertising boardings along one side of the road
   * that starts cleanly and ends cleanly (just like real highway ad strips!).
   */
  private addBillboardRow(
    startSeg: number,
    count: number,
    spacing: number,
    side: -1 | 1,
    offset = 1.56,
    scale = 1.28,
  ): void {
    const kinds: RoadsideSpriteKind[] = ['billboardTurbo', 'billboardSynth', 'billboardBeach'];
    for (let k = 0; k < count; k++) {
      const idx = startSeg + k * spacing;
      if (idx >= this.segments.length) break;
      this.addSprite(idx, {
        kind: kinds[(startSeg + k) % kinds.length],
        // Set back a little further: the boards are drawn at full roadside size (see KIND_SCALE)
        offset: side * (offset + BILLBOARD_SETBACK),
        scale,
      });
    }
  }

  private pickPalm(
    side: -1 | 1,
    seed: number,
    preferOverhang = false,
  ): { kind: RoadsideSpriteKind; extraOffset: number } {
    const r = rand(seed);
    if (preferOverhang) {
      if (r < 0.18) {
        return { kind: side < 0 ? 'palmLeftUpright' : 'palmRightUpright', extraOffset: 0 };
      }
      if (r < 0.55) {
        return { kind: side < 0 ? 'palmLeftArch' : 'palmRightArch', extraOffset: 0.14 };
      }
      return { kind: side < 0 ? 'palmLeftOverhang' : 'palmRightOverhang', extraOffset: 0.28 };
    }
    if (r < 0.42) {
      return { kind: side < 0 ? 'palmLeftUpright' : 'palmRightUpright', extraOffset: 0 };
    }
    if (r < 0.78) {
      return { kind: side < 0 ? 'palmLeftArch' : 'palmRightArch', extraOffset: 0.14 };
    }
    return { kind: side < 0 ? 'palmLeftOverhang' : 'palmRightOverhang', extraOffset: 0.28 };
  }

  /** Low prop for near the road at a fork (bushes, rubble, umbrellas...) */
  private forkLowProp(zone: ZoneId, side: -1 | 1, i: number): RoadsideSprite {
    const r = rand(i * 2.7 + (side > 0 ? 9 : 0));
    switch (zone) {
      case 'forestFork':
        return side < 0 ? { kind: 'rubble', offset: 0, scale: 1.1 } : { kind: 'bush', offset: 0, scale: 1.1 };
      case 'beachFork':
        return side < 0
          ? { kind: r < 0.5 ? 'bush' : 'dryShrub', offset: 0, scale: 1 }
          : { kind: 'beachUmbrella', offset: 0, scale: 1.1 };
      case 'ruinsFork':
        // Left to the temple, right out into the desert
        return side < 0 ? { kind: 'ruinFallenColumn', offset: 0, scale: 1.1 } : { kind: 'dryShrub', offset: 0, scale: 1.1 };
      case 'woodsFork':
        // Left climbs toward Alpine Snow Pass, right bursts into golden Autumn Valley
        return side < 0 ? { kind: 'bracken', offset: 0, scale: 1.05 } : { kind: 'bush', offset: 0, scale: 1.05 };
      case 'neonFork':
        // Left dives into Downtown / Midnight Expressway, right swings out onto the bay causeway
        return side < 0 ? { kind: 'bush', offset: 0, scale: 1.05 } : { kind: 'seaRock', offset: 0, scale: 0.95 };
      case 'shoreFork':
        // Left turns inland into sunlit Amalfi Cliffs & Cypress Ridge, right drops to Surf / Volcanic Atoll
        return side < 0
          ? { kind: 'terracottaWall', offset: 0, scale: 0.95 }
          : { kind: r < 0.6 ? 'beachUmbrella' : 'surfboards', offset: 0, scale: 1 };
      default:
        return { kind: 'bush', offset: 0, scale: 1 };
    }
  }

  private populateZone(span: ZoneSpan): void {
    const { zone, start, end } = span;
    const len = end - start;

    // Curve warning chevrons automatically appear on the outside of sharp bends in every zone
    for (let i = start; i < end; i++) {
      const seg = this.segments[i];
      if (Math.abs(seg.curve) > 2.3 && i % 5 === 0) {
        this.addSprite(i, {
          kind: seg.curve > 0 ? 'chevronRight' : 'chevronLeft',
          offset: seg.curve > 0 ? -1.32 : 1.32,
          scale: 0.85,
        });
      }
    }

    switch (zone.id) {
      case 'oceanDrive': {
        // South Beach Art Deco hotel strip: clean, rhythmic pastel hotels & palms with open sky views
        const facades: RoadsideSpriteKind[] = ['miamiHotel', 'miamiClub', 'miamiTower'];
        for (let i = start + 8; i < end - 14; i++) {
          if ((i - start) % 16 === 0) {
            const leftKind = facades[Math.floor((i - start) / 16) % facades.length];
            const rightKind = facades[(Math.floor((i - start) / 16) + 1) % facades.length];
            this.addSprite(i, {
              kind: leftKind,
              offset: -(2.6 + rand(i * 2.1) * 0.4),
              scale: leftKind === 'miamiTower' ? 1.85 : 1.68,
            });
            this.addSprite(i + 8, {
              kind: rightKind,
              offset: 2.6 + rand(i * 3.3) * 0.4,
              scale: rightKind === 'miamiTower' ? 1.85 : 1.68,
            });
          }
          // Boulevard rhythm: spaced-out royal palms alternating with coconut palms
          if ((i - start) % 17 === 0) {
            const royal = (i - start) % 34 === 17;
            if (royal) {
              this.addSprite(i, { kind: 'royalPalm', offset: -1.62, scale: 1.2 + rand(i * 5.1) * 0.18 });
              this.addSprite(i, { kind: 'royalPalm', offset: 1.62, scale: 1.2 + rand(i * 6.3) * 0.18 });
            } else {
              const pL = this.pickPalm(-1, i * 2.7);
              const pR = this.pickPalm(1, i * 3.9);
              this.addSprite(i, { kind: pL.kind, offset: -(1.56 + pL.extraOffset), scale: 1.15 + rand(i * 4.1) * 0.45 });
              this.addSprite(i, { kind: pR.kind, offset: 1.56 + pR.extraOffset, scale: 1.15 + rand(i * 5.7) * 0.45 });
            }
          }
          if ((i - start) % 14 === 5) {
            this.addSprite(i, { kind: 'bush', offset: -1.48, scale: 0.92 });
            this.addSprite(i, { kind: 'bush', offset: 1.48, scale: 0.92 });
          }
        }
        // Clean highway exit row of 4 advertising boardings right as you leave Ocean Drive
        this.addBillboardRow(end - 20, 4, 5, 1, 1.56, 1.26);
        break;
      }

      case 'palmCanopy': {
        // Tropical palm avenue: rhythmic overhanging palms spaced cleanly so the sky & vista shine
        for (let i = start; i < end; i++) {
          if ((i - start) % 7 === 0) {
            const mix = rand(i * 1.9);
            if (mix < 0.3) {
              const side: -1 | 1 = (i - start) % 14 === 0 ? -1 : 1;
              this.addSprite(i, {
                kind: mix < 0.15 ? 'fanPalm' : 'royalPalm',
                offset: side * (1.7 + rand(i * 2.1) * 0.55),
                scale: 1.2 + rand(i * 2.7) * 0.25,
              });
              continue;
            }
            const pL = this.pickPalm(-1, i * 2.3, true);
            const pR = this.pickPalm(1, i * 3.1 + 11, true);
            this.addSprite(i, {
              kind: pL.kind,
              offset: -(1.48 + pL.extraOffset + rand(i * 4.3) * 0.4),
              scale: 1.0 + rand(i * 5.1) * 0.85,
            });
            this.addSprite(i, {
              kind: pR.kind,
              offset: 1.48 + pR.extraOffset + rand(i * 6.7) * 0.4,
              scale: 1.0 + rand(i * 7.3) * 0.85,
            });
          }
          // Occasional distant palms framing the horizon
          if ((i - start) % 15 === 4) {
            const side: -1 | 1 = (i - start) % 30 === 4 ? -1 : 1;
            const deep = this.pickPalm(side, i * 8.9 + 19, true);
            this.addSprite(i, {
              kind: deep.kind,
              offset: side * (2.9 + rand(i * 9.7) * 1.9),
              scale: 1.15 + rand(i * 10.3) * 0.75,
            });
          }
          if ((i - start) % 13 === 3) {
            this.addSprite(i, { kind: 'bush', offset: -(1.48 + rand(i * 11.1) * 0.35), scale: 1.0 });
            this.addSprite(i, { kind: 'bush', offset: 1.48 + rand(i * 12.3) * 0.35, scale: 1.0 });
          }
        }
        break;
      }

      case 'neonCorridor': {
        // Open neon bay causeway: ocean water shimmering on the right, billboard strips & neon pillars!
        this.addBillboardRow(start + 12, 4, 5, -1, 1.56, 1.28);
        if (len > 140) {
          this.addBillboardRow(start + Math.floor(len * 0.52), 4, 5, -1, 1.56, 1.28);
        }

        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 14 === 0) {
            this.addSprite(i, { kind: 'column', offset: -1.4, scale: 1.08 });
            this.addSprite(i, { kind: 'column', offset: 1.4, scale: 1.08 });
          }
          // (Far enough apart that the light on the car reads lamp by lamp, not as a flicker)
          if (local % 36 === 6) {
            this.addSprite(i, { kind: 'streetLight', offset: -1.46, scale: 1.15 });
          }
          // Distant palms on the landward left & yachts out on the sparkling bay right
          if (local % 16 === 5) {
            const p = this.pickPalm(-1, i * 4.7);
            this.addSprite(i, {
              kind: p.kind,
              offset: -(3.0 + rand(i * 5.9) * 1.4),
              scale: 1.15 + rand(i * 6.3) * 0.55,
            });
          }
          if (local % 34 === 9) {
            this.addSprite(i, {
              kind: 'sailboat',
              offset: 4.8 + rand(i * 7.1) * 4.5,
              scale: 1.5 + rand(i * 8.3) * 0.55,
            });
          }
        }
        break;
      }

      case 'blossomHills': {
        // 3-act spring hills: opens with lush green birches & banyans, blooming into full magenta jacaranda canopy!
        for (let i = start; i < end; i++) {
          const act = (i - start) / Math.max(1, len);
          const jacarandaChance = 0.16 + act * 0.42; // blooms progressively from 16% -> 58%!
          if ((i - start) % 6 === 0) {
            const blossom = (r: number): RoadsideSpriteKind =>
              r < jacarandaChance
                ? 'jacaranda'
                : r < jacarandaChance + 0.24
                  ? 'banyan'
                  : r < jacarandaChance + 0.42
                    ? 'birch'
                    : r < 0.88
                      ? 'pine'
                      : 'umbrellaPine';
            const leftKind = blossom(rand(i * 2.9));
            const rightKind = blossom(rand(i * 3.7 + 5));
            this.addSprite(i, {
              kind: leftKind,
              offset: -(1.6 + rand(i * 4.1) * 0.75),
              scale: 1.25 + rand(i * 5.3) * 0.65,
            });
            this.addSprite(i, {
              kind: rightKind,
              offset: 1.6 + rand(i * 6.1) * 0.75,
              scale: 1.25 + rand(i * 7.1) * 0.65,
            });
          }
          // Deeper botanical grove layer
          if ((i - start) % 12 === 2) {
            const side: -1 | 1 = (i - start) % 24 === 2 ? -1 : 1;
            const r = rand(i * 8.3);
            const kind: RoadsideSpriteKind =
              r < jacarandaChance ? 'jacaranda' : r < 0.65 ? 'banyan' : r < 0.85 ? 'pine' : 'umbrellaPine';
            this.addSprite(i, {
              kind,
              offset: side * (2.95 + rand(i * 9.1) * 1.6),
              scale: 1.55 + rand(i * 10.7) * 0.55,
            });
          }
          if ((i - start) % 4 === 1) {
            this.addSprite(i, { kind: 'bush', offset: -(1.42 + rand(i * 11.7) * 0.35), scale: 1.15 });
            this.addSprite(i, { kind: 'bush', offset: 1.42 + rand(i * 12.9) * 0.35, scale: 1.15 });
          }
        }
        break;
      }

      case 'autumnRoad': {
        // 3-act autumn valley: starts with coastal-edge golden birches/pines -> intensifies into fiery crimson maples!
        for (let i = start; i < end; i++) {
          const act = (i - start) / Math.max(1, len);
          const mapleChance = 0.24 + act * 0.42;
          if ((i - start) % 6 === 0) {
            const tree = (r: number): RoadsideSpriteKind =>
              r < mapleChance
                ? 'autumnMaple'
                : r < mapleChance + 0.22
                  ? 'birch'
                  : r < 0.84
                    ? 'umbrellaPine'
                    : 'pine';
            this.addSprite(i, {
              kind: tree(rand(i * 2.3)),
              offset: -(1.55 + rand(i * 4.7) * 0.7),
              scale: 1.25 + rand(i * 5.9) * 0.65,
            });
            this.addSprite(i, {
              kind: tree(rand(i * 3.1 + 5)),
              offset: 1.55 + rand(i * 6.3) * 0.7,
              scale: 1.25 + rand(i * 7.7) * 0.65,
            });
          }
          if ((i - start) % 12 === 2) {
            const side: -1 | 1 = (i - start) % 24 === 2 ? -1 : 1;
            const r = rand(i * 8.9);
            this.addSprite(i, {
              kind: r < mapleChance + 0.1 ? 'autumnMaple' : r < 0.8 ? 'birch' : 'pine',
              offset: side * (2.9 + rand(i * 9.7) * 1.6),
              scale: 1.55 + rand(i * 10.9) * 0.55,
            });
          }
          if ((i - start) % 4 === 1) {
            this.addSprite(i, { kind: 'bush', offset: -(1.42 + rand(i * 11.3) * 0.35), scale: 1.1 });
            this.addSprite(i, { kind: 'bush', offset: 1.42 + rand(i * 12.1) * 0.35, scale: 1.1 });
          }
        }
        break;
      }

      case 'cypressCanyon': {
        // Sunlit Tuscan Cypress Ridge: alternating terracotta villas, campanile bell towers, vine-draped
        // stone viaducts, terracotta balustrades & lemon groves framed by Italian cypresses & olive trees!
        for (let i = start; i < end; i++) {
          const local = i - start;
          // Intermittent terracotta garden walls along alternating verges
          if (local % 5 === 0) {
            const wallSide: -1 | 1 = Math.floor(i / 28) % 2 === 0 ? -1 : 1;
            this.addSprite(i, { kind: 'terracottaWall', offset: wallSide * 1.48, scale: 1.08 });
          }
          // Sunlit Mediterranean trees (cypress spires, gnarled olives & umbrella pines) framing the road
          if (local % 7 === 0) {
            const pickTree = (r: number): RoadsideSpriteKind =>
              r < 0.48 ? 'cypress' : r < 0.78 ? 'oliveTree' : 'umbrellaPine';
            const side: -1 | 1 = Math.floor(i / 7) % 2 === 0 ? -1 : 1;
            this.addSprite(i, {
              kind: pickTree(rand(i * 3.3)),
              offset: side * (1.72 + rand(i * 5.7) * 0.6),
              scale: 1.24 + rand(i * 6.9) * 0.38,
            });
          }
          // Potted Mediterranean lemon groves tucked near the verge
          if (local % 14 === 5) {
            const side: -1 | 1 = Math.floor(i / 14) % 2 === 0 ? 1 : -1;
            this.addSprite(i, {
              kind: 'lemonGrove',
              offset: side * (1.56 + rand(i * 3.9) * 0.32),
              scale: 1.06,
            });
          }
          // Primary Tuscan architecture flanking both sides of the ridge all the way to the finish
          if (local % 18 === 4) {
            const side: -1 | 1 = Math.floor(i / 18) % 2 === 0 ? -1 : 1;
            const r = rand(i * 4.7);
            const kind: RoadsideSpriteKind = r < 0.48 ? 'tuscanVilla' : r < 0.76 ? 'bellTower' : 'stoneViaduct';
            this.addSprite(i, {
              kind,
              offset: side * (2.85 + rand(i * 5.3) * 0.65),
              scale: kind === 'stoneViaduct' ? 1.7 : 1.5 + rand(i * 5.9) * 0.24,
            });
          }
          // Distant hillside villas, viaducts & cypress accents set back on the ridge
          if (local % 26 === 14) {
            const side: -1 | 1 = Math.floor(i / 26) % 2 === 0 ? 1 : -1;
            const r = rand(i * 9.3);
            const kind: RoadsideSpriteKind =
              r < 0.35 ? 'tuscanVilla' : r < 0.6 ? 'stoneViaduct' : r < 0.8 ? 'bellTower' : 'cypress';
            this.addSprite(i, {
              kind,
              offset: side * (4.4 + rand(i * 10.1) * 1.6),
              scale: kind === 'cypress' ? 1.6 : kind === 'stoneViaduct' ? 1.85 : 1.62 + rand(i * 11.3) * 0.28,
            });
          }
        }
        break;
      }

      case 'midtownStrip': {
        // 3-act city entry out of Beach/Boardwalk: palms & beach clubs -> Art Deco hotels -> soaring condo towers & neon pillars!
        for (let i = start + 4; i < end - 4; i++) {
          const act = (i - start) / Math.max(1, len);
          const facades: RoadsideSpriteKind[] =
            act < 0.35
              ? ['miamiClub', 'miamiHotel', 'miamiClub']
              : act < 0.7
                ? ['miamiHotel', 'miamiTower', 'miamiClub']
                : ['miamiTower', 'miamiHotel', 'miamiTower'];
          if ((i - start) % 15 === 0) {
            const kL = facades[Math.floor((i - start) / 15) % facades.length];
            const kR = facades[(Math.floor((i - start) / 15) + 2) % facades.length];
            this.addSprite(i, {
              kind: kL,
              offset: -(2.55 + rand(i * 2.7) * 0.4),
              scale: kL === 'miamiTower' ? 1.92 : 1.68,
            });
            this.addSprite(i + 7, {
              kind: kR,
              offset: 2.55 + rand(i * 3.5) * 0.4,
              scale: kR === 'miamiTower' ? 1.92 : 1.68,
            });
          }
          if ((i - start) % 19 === 4) {
            this.addSprite(i, { kind: 'royalPalm', offset: -1.58, scale: 1.22 + rand(i * 4.9) * 0.18 });
            this.addSprite(i, { kind: 'royalPalm', offset: 1.58, scale: 1.22 + rand(i * 5.7) * 0.18 });
          }
          if (act > 0.35 && (i - start) % 18 === 0) {
            this.addSprite(i, { kind: 'column', offset: -1.4, scale: 1.08 });
            this.addSprite(i, { kind: 'column', offset: 1.4, scale: 1.08 });
          }
        }
        break;
      }

      case 'sunsetPromenade': {
        // Open oceanfront straight: overhanging palms on ocean side (right), hotels + jacarandas on city side (left)
        this.addBillboardRow(start + 6, 3, 5, -1, 1.58, 1.24);

        for (let i = start; i < end; i++) {
          // Ocean side (RIGHT): rhythmic overhanging sunset palms
          if ((i - start) % 7 === 0) {
            const pR = this.pickPalm(1, i * 3.1, true);
            this.addSprite(i, {
              kind: pR.kind,
              offset: 1.52 + pR.extraOffset + rand(i * 4.3) * 0.35,
              scale: 1.05 + rand(i * 5.1) * 0.72,
            });
          }
          // City side (LEFT): pastel hotels set back behind flowering jacarandas
          if (i >= start + 24) {
            if ((i - start) % 20 === 0) {
              this.addSprite(i, {
                kind: (i - start) % 40 === 0 ? 'miamiHotel' : 'miamiClub',
                offset: -2.8,
                scale: 1.7,
              });
            }
            if ((i - start) % 11 === 4) {
              this.addSprite(i, {
                kind: rand(i * 6.7) < 0.65 ? 'jacaranda' : 'banyan',
                offset: -(1.68 + rand(i * 7.3) * 0.35),
                scale: 1.25 + rand(i * 8.1) * 0.35,
              });
            }
          }
        }
        break;
      }

      case 'fork':
      case 'forestFork':
      case 'beachFork':
      case 'shoreFork':
      case 'ruinsFork':
      case 'woodsFork':
      case 'neonFork': {
        // Between biomes: light low scenery by the road so the split & upcoming horizon read clearly
        const gantry: RoadsideSpriteKind =
          zone.id === 'forestFork'
            ? 'forkGantryForest'
            : zone.id === 'beachFork'
              ? 'forkGantryBeach'
              : zone.id === 'shoreFork'
                ? 'forkGantryShore'
                : zone.id === 'ruinsFork'
                  ? 'forkGantryRuins'
                  : zone.id === 'woodsFork'
                    ? 'forkGantryWoods'
                    : zone.id === 'neonFork'
                      ? 'forkGantryNeon'
                      : 'forkGantry';
        if (this.dividerIndex !== undefined) this.segments[this.dividerIndex].divider = gantry;
        // Early advance overhead gantry on the straight approach BEFORE the fork zone even begins!
        const earlyIdx = start - 130;
        if (earlyIdx >= 30) {
          this.addSprite(earlyIdx, { kind: gantry, offset: 0, scale: 1 });
        }
        for (let i = start; i < end; i++) {
          const local = i - start;
          const split = FORK_SEPARATION * this.segments[i].fork;
          // A last overhead gantry (no middle post!) just before the road splits
          if (local === 20) {
            this.addSprite(i, { kind: gantry, offset: 0, scale: 1 });
          }
          // Open ground: a little low scrub along the outer edges
          for (const side of [-1, 1] as const) {
            if (local % 18 === (side < 0 ? 4 : 13)) {
              const low = this.forkLowProp(zone.id, side, i);
              this.addSprite(i, { ...low, offset: side * (split + 1.6 + rand(i * 3.1 + side) * 1.1) });
            }
          }
          // Once it's splitting, the odd landmark set well back hints at where each road goes
          for (const side of [-1, 1] as const) {
            const taste = FORK_TASTE[zone.id]?.[side < 0 ? 0 : 1];
            if (!taste || split < 0.5 || local % 48 !== (side < 0 ? 0 : 24)) continue;
            let kind = taste[Math.floor(rand(i * 4.7 + side) * taste.length)];
            if (kind.startsWith('palmLeft')) kind = this.pickPalm(side, i * 3.3).kind;
            this.addSprite(i, {
              kind,
              offset: side * (split + 2.7 + rand(i * 6.3 + side) * 1.4),
              scale: 1.25 + rand(i * 2.3 + side) * 0.35,
              ...(kind === 'autumnMaple' ? { variant: TREE_SHADES + Math.floor(rand(i * 8.9) * TREE_AUTUMN) } : {}),
            });
          }
          // A little scrub on the island between the two roads, behind the divider
          if (this.dividerIndex !== undefined && i > this.dividerIndex + 6 && local % 30 === 0) {
            this.addSprite(i, { kind: ISLAND_SCRUB[zone.id] ?? 'dryShrub', offset: 0, scale: 1 });
          }
        }
        break;
      }

      case 'desert': {
        // 3-act Monument Desert: sparse scrub & saguaros -> Joshua trees -> towering red-rock mesas climax!
        for (let i = start; i < end; i++) {
          const local = i - start;
          const act = local / Math.max(1, len);
          if (local % 9 === 0) {
            const side: -1 | 1 = local % 18 === 0 ? -1 : 1;
            const joshuaChance = 0.18 + act * 0.34;
            this.addSprite(i, {
              kind: rand(i * 1.3) < joshuaChance ? 'joshuaTree' : 'cactus',
              offset: side * (1.7 + rand(i * 2.3) * 1.1),
              scale: 1.28 + rand(i * 3.1) * 0.45,
            });
          }
          const mesaEvery = act > 0.55 ? 26 : 42;
          if (act > 0.15 && local % mesaEvery === 11) {
            const side: -1 | 1 = rand(i * 4.7) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: 'mesa',
              offset: side * (6.2 + rand(i * 5.3) * 4.2),
              scale: (1.95 + act * 0.55) + rand(i * 6.1) * 0.65,
            });
          }
          if (local % 13 === 5) {
            const side: -1 | 1 = rand(i * 7.9) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'dryShrub', offset: side * (1.55 + rand(i * 8.3) * 1.3), scale: 1.05 });
          }
        }
        break;
      }

      case 'patterdale': {
        // Patterdale by Ullswater: fells on the right and across the lake (see fellTerrain.ts),
        // villages of whitewashed and slate cottages, stone walls, birches, sheep & bracken
        const homes = lakesHomes(start, end, 320);
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 2 === 0) {
            this.addSprite(i, { kind: 'drystoneWall', offset: -1.48, scale: 1.18 });
            const fence = Math.floor(local / 44) % 2 === 1;
            this.addSprite(i, { kind: fence ? 'woodenFence' : 'drystoneWall', offset: 1.48, scale: 1.18 });
          }
          const home = homes.get(i);
          if (home) this.addSprite(i, { ...home, offset: home.side * home.offset });
          if (local % 13 === 4 && !nearHome(homes, i, 1)) {
            const r = rand(i * 2.3);
            const kind: RoadsideSpriteKind = r < 0.3 ? 'autumnMaple' : r < 0.68 ? 'birch' : 'pine';
            this.addSprite(i, { kind, offset: 2.35 + rand(i * 2.9) * 1.6, scale: 1.2 + rand(i * 3.1) * 0.35 });
          }
          if (local % 18 === 8 && !nearHome(homes, i, -1)) {
            this.addSprite(i, { kind: 'birch', offset: -(2.2 + rand(i * 3.7) * 0.6), scale: 1.12 });
          }
          if (local % 16 === 6) this.addSprite(i, { kind: 'herdwick', offset: 2.0 + rand(i * 4.3) * 2.6, scale: 1 });
          if (local % 11 === 2) {
            const side: -1 | 1 = rand(i * 5.1) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'bracken', offset: side * (1.66 + rand(i * 5.7) * 0.5), scale: 0.95 });
          }
          if (local % 150 === 75) this.addSprite(i, { kind: 'waterfall', offset: 5.6 + rand(i * 6.3) * 0.8, scale: 1.15 });
          if (local % 28 === 14) this.addSprite(i, { kind: 'crag', offset: 4.2 + rand(i * 6.9) * 2, scale: 1.28 });
          // Yachts out on Ullswater
          if (local % 70 === 30) this.addSprite(i, { kind: 'sailboat', offset: -(4 + rand(i * 7.7) * 1.7), scale: 1.2 });
        }
        break;
      }

      case 'kirkstonePass': {
        // Kirkstone Pass: the road climbs between two great fells (see fellTerrain.ts), past
        // crags, stone walls, waterfalls, lonely farms & the inn at the top
        const homes = lakesHomes(start, end, 0);
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 2 === 0) {
            this.addSprite(i, { kind: 'drystoneWall', offset: -1.48, scale: 1.18 });
            this.addSprite(i, { kind: 'drystoneWall', offset: 1.48, scale: 1.18 });
          }
          const home = homes.get(i);
          if (home) this.addSprite(i, { ...home, offset: home.side * home.offset });
          if (local % 13 === 0) {
            const side: -1 | 1 = local % 26 === 0 ? -1 : 1;
            if (!nearHome(homes, i, side)) {
              this.addSprite(i, { kind: 'crag', offset: side * (2.4 + rand(i * 2.7) * 1.3), scale: 1.2 + rand(i * 3.3) * 0.55 });
            }
          }
          if (local % 19 === 9) {
            const side: -1 | 1 = rand(i * 3.9) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'crag', offset: side * (4.4 + rand(i * 4.1) * 2.4), scale: 1.55 + rand(i * 4.7) * 0.45 });
          }
          if (local % 10 === 3) {
            const side: -1 | 1 = rand(i * 5.3) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'bracken', offset: side * (1.66 + rand(i * 5.9) * 0.6), scale: 0.95 });
          }
          if (local % 14 === 11) {
            const side: -1 | 1 = rand(i * 6.1) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'herdwick', offset: side * (2.0 + rand(i * 6.7) * 2.6), scale: 1 });
          }
          if (local % 24 === 12 && !nearHome(homes, i, -1)) this.addSprite(i, { kind: 'pine', offset: -(2.8 + rand(i * 7.3) * 1.2), scale: 1.08 });
          if (local % 110 === 48) {
            const side: -1 | 1 = local % 220 === 48 ? 1 : -1;
            this.addSprite(i, { kind: 'waterfall', offset: side * (5.2 + rand(i * 7.9) * 0.8), scale: 1.2 });
          }
        }
        break;
      }

      case 'alpinePass': {
        // Alpine Snow Pass: snow-laden spruce pines, warmly lit chalets, glacier crags, ski trail signs & drifting snow!
        for (let i = start; i < end; i++) {
          const local = i - start;
          const act = local / Math.max(1, len);
          // Rhythmic snow-laden alpine pines flanking the mountain pass
          if (local % 13 === 0) {
            this.addSprite(i, {
              kind: 'snowPine',
              offset: -(1.65 + rand(i * 2.3) * 0.65),
              scale: 1.22 + rand(i * 3.1) * 0.48,
            });
            this.addSprite(i, {
              kind: 'snowPine',
              offset: 1.65 + rand(i * 4.1) * 0.65,
              scale: 1.22 + rand(i * 5.3) * 0.48,
            });
          }
          // Low sculpted snowdrifts along the verges
          if (local % 9 === 3) {
            const side: -1 | 1 = local % 18 === 3 ? -1 : 1;
            this.addSprite(i, {
              kind: 'snowDrift',
              offset: side * (1.5 + rand(i * 6.1) * 0.45),
              scale: 1.05 + rand(i * 6.7) * 0.25,
            });
          }
          // Classic red-and-white alpine ski pass markers
          if (local % 28 === 12) {
            const side: -1 | 1 = local % 56 === 12 ? -1 : 1;
            this.addSprite(i, { kind: 'skiSign', offset: side * 1.56, scale: 1.05 });
          }
          // Cozy glowing Swiss timber chalets nestled in the snow
          if (local % 46 === 20) {
            const side: -1 | 1 = local % 92 === 20 ? -1 : 1;
            this.addSprite(i, {
              kind: 'alpineChalet',
              offset: side * (2.85 + rand(i * 7.3) * 0.65),
              scale: 1.38 + rand(i * 7.9) * 0.2,
            });
          }
          // Craggy snow-capped cliff boulders
          if (local % 22 === 9) {
            const side: -1 | 1 = rand(i * 8.3) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: 'snowCrag',
              offset: side * (3.1 + rand(i * 8.9) * 1.5),
              scale: 1.25 + rand(i * 9.7) * 0.45,
            });
          }
          // Towering distant glacier spires building up toward the summit climax
          if (local % (act > 0.45 ? 28 : 40) === 15) {
            const side: -1 | 1 = local % 80 === 15 ? -1 : 1;
            this.addSprite(i, {
              kind: 'glacierSpire',
              offset: side * (6.2 + rand(i * 10.3) * 3.4),
              scale: 1.95 + act * 0.45 + rand(i * 11.1) * 0.55,
            });
          }
        }
        break;
      }

      case 'alpineCliffs':
      case 'alpineBalcony': {
        // Cliff roads: boulders and pines at the foot of the wall. (Nothing stands on the other
        // side but a barrier: see valley.ts)
        const wall = zone.id === 'alpineCliffs' ? -1 : 1;
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 17 === 0) this.addSprite(i, { kind: 'pine', offset: wall * (1.78 + rand(i * 2.3) * 0.5), scale: 0.8 + rand(i * 3.1) * 0.45 });
          if (local % 11 === 4) this.addSprite(i, { kind: 'crag', offset: wall * (1.9 + rand(i * 4.7) * 0.5), scale: 0.6 + rand(i * 5.3) * 0.5 });
          if (local % 7 === 3) this.addSprite(i, { kind: 'bracken', offset: wall * (1.62 + rand(i * 5.9) * 0.4), scale: 0.9 });
          if (local % 190 === 120) this.addSprite(i, { kind: 'waterfall', offset: wall * (2.75 + rand(i * 6.1) * 0.3), scale: 1.25 });
        }
        break;
      }

      case 'volcanicAtoll': {
        // Volcanic Surf Atoll: dark basalt sea stacks, flaming tiki totems, tropical ferns, outrigger canoes & reef arches!
        for (let i = start; i < end; i++) {
          const local = i - start;
          const act = local / Math.max(1, len);
          // Inland left: lush volcanic ferns, flaming tiki totems, palms & dark lava cliffs
          if (local % 10 === 2) {
            this.addSprite(i, {
              kind: 'tropicalFern',
              offset: -(1.55 + rand(i * 2.1) * 0.55),
              scale: 1.08 + rand(i * 2.9) * 0.25,
            });
          }
          if (local % 18 === 6) {
            this.addSprite(i, {
              kind: 'tikiTotem',
              offset: -(2.15 + rand(i * 3.3) * 0.5),
              scale: 1.26 + rand(i * 3.9) * 0.22,
            });
          }
          if (local % 15 === 0) {
            const p = this.pickPalm(-1, i * 4.3, true);
            this.addSprite(i, {
              kind: rand(i * 4.7) < 0.35 ? 'fanPalm' : p.kind,
              offset: -(2.4 + rand(i * 5.1) * 1.1),
              scale: 1.22 + rand(i * 5.7) * 0.35,
            });
          }
          if (local % (act > 0.45 ? 24 : 34) === 11) {
            this.addSprite(i, {
              kind: 'lavaCliff',
              offset: -(4.4 + rand(i * 6.3) * 2.4),
              scale: 1.75 + act * 0.35 + rand(i * 6.9) * 0.5,
            });
          }
          // Seaward right: Polynesian outrigger canoes, reef stone arches, basalt sea stacks & sailboats
          if (local % 26 === 8) {
            this.addSprite(i, {
              kind: 'outriggerCanoe',
              offset: 1.85 + rand(i * 7.3) * 0.65,
              scale: 1.12,
            });
          }
          if (local % 36 === 18) {
            this.addSprite(i, {
              kind: 'coralArch',
              offset: 3.1 + rand(i * 8.1) * 1.2,
              scale: 1.48 + rand(i * 8.7) * 0.32,
            });
          }
          if (local % 20 === 4) {
            this.addSprite(i, {
              kind: 'volcanicRock',
              offset: 3.6 + rand(i * 9.3) * 2.4,
              scale: 1.42 + rand(i * 9.9) * 0.45,
            });
          }
          if (local % 42 === 22) {
            this.addSprite(i, {
              kind: 'sailboat',
              offset: 6.0 + rand(i * 10.7) * 4.2,
              scale: 1.55 + rand(i * 11.3) * 0.5,
            });
          }
        }
        break;
      }

      case 'mojaveStrip': {
        // Retro 1980s Vegas/Mojave Neon Strip: glowing motels, chrome diners, starburst welcome signs & neon casino pylons!
        for (let i = start; i < end; i++) {
          const local = i - start;
          const act = local / Math.max(1, len);
          // Roadside desert oasis palms with warm uplighting
          if (local % 22 === 0) {
            this.addSprite(i, { kind: 'desertPalm', offset: -(1.68 + rand(i * 2.1) * 0.3), scale: 1.24 + rand(i * 2.7) * 0.22 });
            this.addSprite(i, { kind: 'desertPalm', offset: 1.68 + rand(i * 3.1) * 0.3, scale: 1.24 + rand(i * 3.7) * 0.22 });
          }
          // Glowing Route-66 motel arrow signs
          if (local % 20 === 5) {
            const side: -1 | 1 = local % 40 === 5 ? -1 : 1;
            this.addSprite(i, { kind: 'routeSign', offset: side * 1.62, scale: 1.12 });
          }
          // Retro desert motels & gleaming chrome roadside diners
          if (local % 32 === 10) {
            const side: -1 | 1 = local % 64 === 10 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 4.3) < 0.52 ? 'vegasMotel' : 'neonDiner',
              offset: side * (2.85 + rand(i * 4.9) * 0.45),
              scale: 1.55 + rand(i * 5.3) * 0.22,
            });
          }
          // Towering Vegas starburst welcome signs & glittering casino neon pylons building toward the finish!
          if (local % (act > 0.45 ? 24 : 34) === 18) {
            const side: -1 | 1 = local % 48 === 18 ? 1 : -1;
            this.addSprite(i, {
              kind: rand(i * 6.1) < 0.5 ? 'vegasSign' : 'desertTower',
              offset: side * (2.35 + rand(i * 6.7) * 0.55),
              scale: 1.48 + act * 0.25 + rand(i * 7.1) * 0.2,
            });
          }
          // Occasional distant desert mesa & cactus anchoring the desert highway vibe
          if (local % 44 === 26) {
            const side: -1 | 1 = rand(i * 8.1) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'mesa', offset: side * (7.2 + rand(i * 8.7) * 3.5), scale: 2.0 });
          }
          if (local % 17 === 9) {
            const side: -1 | 1 = rand(i * 9.3) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'cactus', offset: side * (3.9 + rand(i * 9.9) * 1.8), scale: 1.2 });
          }
        }
        break;
      }

      case 'amalfiCoast': {
        // Sun-drenched Italian Amalfi / Tuscan Cliffside Village: ochre villas, stone viaducts, campanile bell towers & olive/lemon groves!
        for (let i = start; i < end; i++) {
          const local = i - start;
          // Classic limestone & terracotta roadside balustrade along the coastal ledge
          if (local % 4 === 0) {
            this.addSprite(i, { kind: 'terracottaWall', offset: 1.48, scale: 1.1 });
          }
          // Inland left: sunlit olive trees, lemon groves, terracotta villas, stone viaduct arches & campanile bell towers
          if (local % 12 === 2) {
            const r = rand(i * 2.3);
            this.addSprite(i, {
              kind: r < 0.55 ? 'oliveTree' : r < 0.8 ? 'cypress' : 'umbrellaPine',
              offset: -(1.85 + rand(i * 2.9) * 0.9),
              scale: 1.24 + rand(i * 3.3) * 0.35,
            });
          }
          if (local % 15 === 6) {
            this.addSprite(i, { kind: 'lemonGrove', offset: -(1.56 + rand(i * 3.9) * 0.35), scale: 1.06 });
          }
          if (local % 26 === 8) {
            const r = rand(i * 4.7);
            const kind: RoadsideSpriteKind = r < 0.5 ? 'tuscanVilla' : r < 0.78 ? 'bellTower' : 'stoneViaduct';
            this.addSprite(i, {
              kind,
              offset: -(2.95 + rand(i * 5.3) * 0.75),
              scale: kind === 'stoneViaduct' ? 1.72 : 1.54 + rand(i * 5.9) * 0.22,
            });
          }
          // Occasional distant sailboats far out on the sparkling Riviera sea right
          if (local % 42 === 16) {
            this.addSprite(i, { kind: 'sailboat', offset: 6.2 + rand(i * 6.7) * 4.5, scale: 1.5 });
          }
          if (local % 34 === 22) {
            this.addSprite(i, { kind: 'seaRock', offset: 4.2 + rand(i * 7.3) * 2.2, scale: 1.32 });
          }
        }
        break;
      }

      case 'midnightExpressway': {
        // Tokyo/Miami Midnight Urban Expressway: sleek sound barriers, sodium twin-lamps, flyover viaduct pillars, cyber sign towers & overhead gantries!
        for (let i = start; i < end; i++) {
          const local = i - start;
          // Continuous glowing acoustic highway sound barriers flanking both edges
          if (local % 3 === 0) {
            this.addSprite(i, { kind: 'soundBarrier', offset: -1.48, scale: 1.15 });
            this.addSprite(i, { kind: 'soundBarrier', offset: 1.48, scale: 1.15 });
          }
          // Rhythmic overhead midnight highway light-portal gantries cars blast right underneath!
          if (local > 24 && local < len - 36 && local % 96 === 48) {
            this.addSprite(i, { kind: 'expresswayGantry', offset: 0, scale: 1 });
          }
          // Curved twin-arm amber sodium expressway lamps, spaced so their light on the car doesn't flicker
          if (local % 36 === 4) {
            this.addSprite(i, { kind: 'sodiumLamp', offset: -1.56, scale: 1.24 });
            this.addSprite(i, { kind: 'sodiumLamp', offset: 1.56, scale: 1.24 });
          }
          // Towering brutalist concrete flyover viaduct pillars & stacked vertical neon billboard towers
          if (local % 18 === 0) {
            const side: -1 | 1 = local % 36 === 0 ? -1 : 1;
            const kind: RoadsideSpriteKind = rand(i * 3.1) < 0.55 ? 'neonBillTower' : 'flyoverPillar';
            this.addSprite(i, {
              kind,
              offset: side * (2.65 + rand(i * 3.7) * 0.55),
              scale: 1.85 + rand(i * 4.3) * 0.35,
            });
          }
          // Illuminated highway exit signs & occasional glowing electronic toll booth kiosks
          if (local % 26 === 10) {
            const side: -1 | 1 = local % 52 === 10 ? 1 : -1;
            this.addSprite(i, { kind: 'metroSign', offset: side * 1.92, scale: 1.15 });
          }
          if (local % 64 === 32) {
            const side: -1 | 1 = local % 128 === 32 ? -1 : 1;
            this.addSprite(i, { kind: 'tollBooth', offset: side * 2.15, scale: 1.26 });
          }
        }
        break;
      }

      case 'egyptValley': {
        // 3-act Valley of Kings: papyrus & lotus avenue -> sphinxes & pylons -> towering Great Pyramids climax!
        const MID: RoadsideSpriteKind[] = ['anubisShrine', 'pharaohColossus', 'obelisk', 'anubisShrine'];
        for (let i = start; i < end; i++) {
          const local = i - start;
          const act = local / Math.max(1, len);
          if (local % 14 === 0) this.addSprite(i, { kind: 'lotusColumn', offset: -1.68, scale: 1.3 });
          if (local % 14 === 7) this.addSprite(i, { kind: 'lotusColumn', offset: 1.68, scale: 1.3 });
          if (local % 12 === 4) {
            const side: -1 | 1 = rand(i * 7.3) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 7.9) < 0.6 ? 'papyrus' : 'dryShrub',
              offset: side * (1.5 + rand(i * 8.1) * 0.6),
              scale: 1.05,
            });
          }
          if (act > 0.15 && local % 16 === 3) {
            const side: -1 | 1 = local % 32 === 3 ? -1 : 1;
            this.addSprite(i, {
              kind: MID[Math.floor(rand(i * 4.3) * MID.length)],
              offset: side * (2.8 + rand(i * 4.7) * 1.2),
              scale: 1.38 + rand(i * 5.1) * 0.28,
            });
          }
          if (local % 19 === 9) {
            const side: -1 | 1 = rand(i * 9.7) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'royalPalm', offset: side * (3.8 + rand(i * 10.3) * 1.6), scale: 1.18 + rand(i * 10.9) * 0.28 });
          }
          if (act > 0.25 && local % 40 === 14) {
            const side: -1 | 1 = local % 80 === 14 ? 1 : -1;
            this.addSprite(i, { kind: 'sphinx', offset: side * (4.9 + rand(i * 6.7) * 1.2), scale: 1.58 });
          }
          if (act > 0.3 && local % 42 === 34) {
            const side: -1 | 1 = local % 84 === 34 ? -1 : 1;
            this.addSprite(i, { kind: 'templePylon', offset: side * (5.3 + rand(i * 6.1) * 1.5), scale: 1.65 });
          }
          if (act > 0.42 && local % 36 === 19) {
            const side: -1 | 1 = rand(i * 11.7) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'egyptPyramid', offset: side * (8.2 + rand(i * 12.3) * 3.8), scale: 2.15 + act * 0.35 + rand(i * 12.9) * 0.65 });
          }
        }
        break;
      }

      case 'neonCity': {
        // 3-act Neon Downtown: arcade boulevard -> towering twin skyscraper canyons -> peak skyline!
        for (let i = start; i < end; i++) {
          const local = i - start;
          const act = local / Math.max(1, len);
          const towerStep = act < 0.3 ? 16 : 12;
          if (local % towerStep === 0) {
            this.addSprite(i, {
              kind: local % (towerStep * 2) === 0 ? 'neonTowerPink' : 'neonTowerCyan',
              offset: -(2.55 + rand(i * 2.9) * 0.55),
              scale: 1.75 + act * 0.3 + rand(i * 3.7) * 0.4,
            });
          }
          if (local % towerStep === Math.floor(towerStep / 2)) {
            this.addSprite(i, {
              kind: local % (towerStep * 2) === Math.floor(towerStep / 2) ? 'neonTowerCyan' : 'neonTowerPink',
              offset: 2.55 + rand(i * 4.1) * 0.55,
              scale: 1.75 + act * 0.3 + rand(i * 4.9) * 0.4,
            });
          }
          if (local % 9 === 2) {
            this.addSprite(i, { kind: 'streetLight', offset: -1.42, scale: 1.18 });
            this.addSprite(i, { kind: 'streetLight', offset: 1.42, scale: 1.18 });
          }
          if (local % 17 === 8) {
            const side: -1 | 1 = local % 34 === 8 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 6.7) < 0.5 ? 'neonSignArcade' : 'neonSignDisco',
              offset: side * 1.95,
              scale: 1.14,
            });
          }
        }
        // A row of boardings to announce downtown
        this.addBillboardRow(start + 8, 3, 5, -1, 1.58, 1.24);
        break;
      }

      case 'ancientRuins': {
        // 3-act Ancient Ruins: scattered rubble & broken pillars -> colonnade & braziers -> monumental temples & pyramids!
        const RUIN_LOW: RoadsideSpriteKind[] = ['rubble', 'ruinFallenColumn', 'ruinBrazier'];
        const RUIN_MID: RoadsideSpriteKind[] = ['ruinStatue', 'ruinWall', 'ruinMonolith', 'ruinArch'];
        const RUIN_BIG: RoadsideSpriteKind[] = ['ruinTemple', 'ruinPyramid', 'obelisk', 'ruinStatue'];
        const pickFrom = (list: RoadsideSpriteKind[], seed: number): RoadsideSpriteKind =>
          list[Math.floor(rand(seed) * list.length)];
        for (let i = start; i < end; i++) {
          const local = i - start;
          const act = local / Math.max(1, len);
          const brokenChance = 0.72 - act * 0.48; // starts mostly broken, becomes intact grand colonnade!
          if (local % 9 === 0) {
            const broken = rand(i * 2.1) < brokenChance;
            this.addSprite(i, { kind: broken ? 'ruinColumnBroken' : 'ruinColumn', offset: -1.68, scale: 1.32 });
          }
          if (local % 9 === 4) {
            const broken = rand(i * 3.3) < brokenChance;
            this.addSprite(i, { kind: broken ? 'ruinColumnBroken' : 'ruinColumn', offset: 1.68, scale: 1.32 });
          }
          if (local % 12 === 5) {
            const side: -1 | 1 = rand(i * 7.1) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: pickFrom(RUIN_LOW, i * 8.3), offset: side * (1.55 + rand(i * 8.7) * 0.9), scale: 1.08 });
          }
          if (act > 0.15 && local % 15 === 3) {
            const side: -1 | 1 = local % 30 === 3 ? -1 : 1;
            this.addSprite(i, { kind: pickFrom(RUIN_MID, i * 4.9), offset: side * (2.8 + rand(i * 4.1) * 1.2), scale: 1.45 + rand(i * 5.3) * 0.35 });
          }
          if (act > 0.35 && local % 24 === 11) {
            const side: -1 | 1 = local % 48 === 11 ? 1 : -1;
            this.addSprite(i, { kind: pickFrom(RUIN_BIG, i * 6.7), offset: side * (4.2 + rand(i * 6.3) * 1.8), scale: 1.65 + act * 0.2 + rand(i * 9.1) * 0.4 });
          }
          if (act > 0.25 && local % 22 === 15) {
            const side: -1 | 1 = rand(i * 10.1) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 11.3) < 0.5 ? 'ruinColumn' : pickFrom(RUIN_MID, i * 12.7),
              offset: side * (5.4 + rand(i * 13.1) * 2),
              scale: 1.5 + rand(i * 14.9) * 0.35,
            });
          }
        }
        break;
      }

      case 'deepForest': {
        // 3-act Deep Forest: enters sunlit pines (clear air) -> deepens into towering misty evergreen canopy!
        for (let i = start; i < end; i++) {
          const local = i - start;
          const act = local / Math.max(1, len);
          // Let fog roll in gradually once you're deep beneath the canopy rather than immediately at the fork
          this.segments[i].foggy = act >= 0.26;
          if (local % 5 === 0) {
            const wood = (r: number): RoadsideSpriteKind => (r < 0.62 ? 'pine' : r < 0.9 ? 'cypress' : 'birch');
            this.addSprite(i, { kind: wood(rand(i * 2.1)), offset: -1.6, scale: 1.2 });
            this.addSprite(i, { kind: wood(rand(i * 3.7)), offset: 1.6, scale: 1.2 });
          }
          const layers = act < 0.25 ? 2 : 3;
          for (let layer = 0; layer < layers; layer++) {
            if ((local + layer) % 8 === 0) {
              const side: -1 | 1 = (local + layer) % 16 === 0 ? -1 : 1;
              this.addSprite(i, {
                kind: rand(i * 9.1 + layer) < 0.75 ? 'pine' : 'cypress',
                offset: side * (2.7 + layer * 1.2 + rand(i * 4.3 + layer) * 0.9),
                scale: 1.7 + rand(i * 5.9 + layer) * 0.8,
              });
            }
          }
          if (local % 5 === 2) {
            this.addSprite(i, { kind: 'bush', offset: -(1.42 + rand(i * 11.3) * 0.3), scale: 1.1 });
            this.addSprite(i, { kind: 'bush', offset: 1.42 + rand(i * 12.1) * 0.3, scale: 1.1 });
          }
        }
        break;
      }

      case 'miamiBeach': {
        // Wide sun-drenched Coconut Beach: open golden sand, spaced umbrellas & sailboats on turquoise water
        for (let i = start; i < end; i++) {
          const local = i - start;
          // Inland: groups of palms with open sand between them...
          if (local % 72 < 30 && local % 10 === 0) {
            const r = rand(i * 2.9);
            const kind: RoadsideSpriteKind =
              r < 0.35 ? 'royalPalm' : r < 0.6 ? 'fanPalm' : this.pickPalm(-1, i * 3.3).kind;
            this.addSprite(i, { kind, offset: -(2.5 + rand(i * 4.1) * 1.1), scale: 1.2 + rand(i * 4.9) * 0.28 });
          }
          // ...beach huts and parasols in the gaps, and a hotel now and then, well back on the dunes
          if (local % 72 === 44 || local % 72 === 50) {
            this.addSprite(i, { kind: local % 72 === 44 ? 'beachHutPink' : 'beachHutMint', offset: -2.7, scale: 1.2 });
          }
          if (local % 72 === 58 || local % 72 === 64) {
            this.addSprite(i, { kind: 'beachUmbrella', offset: -(2 + rand(i * 6.1) * 0.7), scale: 1.2 });
          }
          if (local % 96 === 52) {
            this.addSprite(i, {
              kind: rand(i * 8.3) < 0.5 ? 'miamiClub' : 'miamiHotel',
              offset: -(5.6 + rand(i * 9.3) * 0.8),
              scale: 1.8,
            });
          }
          if (local % 54 === 28) this.addSprite(i, { kind: 'volleyballNet', offset: -2.2, scale: 1.25 });
          if (local % 9 === 3) {
            this.addSprite(i, {
              kind: 'beachUmbrella',
              offset: 1.75 + rand(i * 6.7) * 1.35,
              scale: 1.1 + rand(i * 7.9) * 0.35,
            });
          }
          if (local % 42 === 19) this.addSprite(i, { kind: 'lifeguardTower', offset: 2.65, scale: 1.48 });
          if (local % 34 === 10) this.addSprite(i, { kind: 'surfboards', offset: 2.25, scale: 1.18 });
          if (local % 26 === 13) this.addSprite(i, { kind: 'fanPalm', offset: 1.9 + rand(i * 5.5) * 0.5, scale: 1.08 });
          if (local % 34 === 6) {
            this.addSprite(i, { kind: 'sailboat', offset: 5.2 + rand(i * 10.7) * 5, scale: 1.55 + rand(i * 11.3) * 0.7 });
          }
          if (local % 60 === 34) this.addSprite(i, { kind: 'seaRock', offset: 4.4 + rand(i * 12.1) * 2, scale: 1.45 });
        }
        break;
      }

      case 'boardwalk': {
        // Pastel beach huts & tiki bars spaced cleanly inland, open beach & yachts seaward
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 10 === 0) {
            this.addSprite(i, {
              kind: local % 20 === 0 ? 'beachHutPink' : 'beachHutMint',
              offset: -(2.05 + rand(i * 2.3) * 0.25),
              scale: 1.24,
            });
          }
          if (local % 36 === 17) this.addSprite(i, { kind: 'tikiBar', offset: -2.65, scale: 1.28 });
          if (local % 16 === 8) this.addSprite(i, { kind: 'royalPalm', offset: -(3.3 + rand(i * 3.9) * 0.7), scale: 1.28 });
          if (local % 10 === 4) {
            this.addSprite(i, { kind: 'beachUmbrella', offset: 1.85 + rand(i * 4.7) * 1.2, scale: 1.12 });
          }
          if (local % 44 === 24) this.addSprite(i, { kind: 'volleyballNet', offset: 2.35, scale: 1.28 });
          if (local % 30 === 7) {
            this.addSprite(i, { kind: 'sailboat', offset: 5.2 + rand(i * 6.1) * 4, scale: 1.7 + rand(i * 6.9) * 0.55 });
          }
        }
        break;
      }

      case 'coastHighway': {
        // Panoramic clifftop highway: airy Mediterranean stone pines inland, sparkling sea & lighthouse seaward
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 17 === 0) {
            this.addSprite(i, {
              kind: rand(i * 2.1) < 0.6 ? 'umbrellaPine' : 'cypress',
              offset: -(1.9 + rand(i * 2.9) * 1.3),
              scale: 1.28 + rand(i * 3.7) * 0.38,
            });
          }
          if (local % 34 === 9) {
            this.addSprite(i, { kind: 'umbrellaPine', offset: -(3.6 + rand(i * 4.3) * 1.7), scale: 1.52 });
          }
          if (local % 10 === 4) this.addSprite(i, { kind: 'bush', offset: -(1.52 + rand(i * 5.1) * 0.35), scale: 0.96 });
          if (local % 96 === 48) this.addSprite(i, { kind: 'lighthouse', offset: 2.55, scale: 1.65 });
          if (local % 24 === 11) this.addSprite(i, { kind: 'seaRock', offset: 3.4 + rand(i * 6.7) * 2.5, scale: 1.38 });
          if (local % 38 === 19) {
            this.addSprite(i, { kind: 'sailboat', offset: 5.2 + rand(i * 7.3) * 5, scale: 1.65 + rand(i * 7.9) * 0.55 });
          }
        }
        break;
      }

      case 'surfBeach': {
        // Surf coast: open sand with spaced board racks, beach shacks, fan palms & surf vista
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 17 === 0) {
            this.addSprite(i, { kind: 'fanPalm', offset: -(1.9 + rand(i * 2.7) * 0.95), scale: 1.2 + rand(i * 3.1) * 0.28 });
          }
          if (local % 22 === 10) {
            this.addSprite(i, {
              kind: rand(i * 3.9) < 0.5 ? 'beachHutPink' : 'beachHutMint',
              offset: -(2.65 + rand(i * 4.3) * 0.45),
              scale: 1.24,
            });
          }
          if (local % 44 === 22) this.addSprite(i, { kind: 'tikiBar', offset: -2.9, scale: 1.28 });
          if (local % 16 === 6) this.addSprite(i, { kind: 'royalPalm', offset: -(3.7 + rand(i * 5.3) * 1.2), scale: 1.28 });
          if (local % 12 === 4) this.addSprite(i, { kind: 'surfboards', offset: 1.95 + rand(i * 5.9) * 1.0, scale: 1.18 });
          if (local % 13 === 8) this.addSprite(i, { kind: 'beachUmbrella', offset: 2.05 + rand(i * 6.3) * 1.0, scale: 1.08 });
          if (local % 38 === 17) this.addSprite(i, { kind: 'lifeguardTower', offset: 2.75, scale: 1.48 });
          if (local % 32 === 14) this.addSprite(i, { kind: 'seaRock', offset: 3.9 + rand(i * 7.1) * 2, scale: 1.3 });
          if (local % 34 === 5) {
            this.addSprite(i, { kind: 'sailboat', offset: 5.5 + rand(i * 8.7) * 4, scale: 1.55 + rand(i * 9.1) * 0.55 });
          }
        }
        break;
      }
    }
  }

  /** Chequered line across the road with an overhead banner. */
  markLine(index: number, banner: 'startBanner' | 'finishBanner'): this {
    for (const i of [index, index + 1]) {
      if (this.segments[i]) this.segments[i].checker = true;
    }
    this.lineSprites.push({ index, banner });
    return this;
  }

  /** Finish straight: run-in, line, then a straight run-off to stop on. */
  addFinish(zoneId: ZoneId, lead: number, runoff: number): this {
    this.addSection(zoneId, 0, lead, 0, 0, 0);
    this.finishIndex = this.segments.length;
    this.addSection(zoneId, 0, runoff, 0, 0, 0);
    return this.markLine(this.finishIndex, 'finishBanner');
  }

  /** Lays out a list of course steps from course.ts. */
  addSteps(steps: CourseStep[]): this {
    for (const step of steps) {
      switch (step.type) {
        case 'section':
          this.addSection(step.zone, step.enter, step.hold, step.leave, step.curve, step.hill);
          break;
        case 'fork':
          this.addForkZone(step.kind);
          break;
        case 'finish':
          this.addFinish(step.zone, step.lead, step.runoff);
          break;
      }
    }
    return this;
  }

  build(): Route {
    // Merge contiguous same-zone sections so 3-act progression runs smoothly across each full biome
    const mergedSpans: ZoneSpan[] = [];
    for (const span of this.spans) {
      const prev = mergedSpans[mergedSpans.length - 1];
      if (prev && prev.zone.id === span.zone.id && prev.end === span.start) {
        prev.end = span.end;
      } else {
        mergedSpans.push({ zone: span.zone, start: span.start, end: span.end });
      }
    }

    // Populate each distinct zone along the highway
    for (const span of mergedSpans) {
      this.populateZone(span);
    }

    this.addDeepScenery(mergedSpans);
    this.blendZoneScenery(mergedSpans);
    this.regularizeRoadsideTrees();
    this.thinEntry();
    this.blendZoneBoundaries();
    this.blendEntry();

    // Keep the start/finish area clear so the banner and line read cleanly
    for (const { index, banner } of this.lineSprites) {
      for (let i = Math.max(0, index - 3); i <= index + 3 && i < this.segments.length; i++) {
        this.segments[i].sprites = this.segments[i].sprites.filter((sp) => Math.abs(sp.offset) > 2.2);
      }
      this.addSprite(index, { kind: banner, offset: 0, scale: 1 });
    }

    this.placePickups();

    // Bake each road's sideways shift into its world-space points
    for (let j = 0; j < this.segments.length; j++) {
      const seg = this.segments[j];
      const nextLateral = this.segments[j + 1]?.lateral ?? seg.lateral;
      seg.p1.world.x = seg.lateral * ROAD_HALF_WIDTH;
      seg.p2.world.x = nextLateral * ROAD_HALF_WIDTH;
    }

    return {
      id: this.routeId,
      segments: this.segments,
      length: this.segments.length * SEGMENT_LENGTH,
      finishIndex: this.finishIndex,
      dividerIndex: this.dividerIndex,
    };
  }

  /**
   * Arcade-style tree rows: trees hugging the road are snapped onto a fixed
   * lane per side, evenly spaced and staggered left/right, at one consistent
   * size, so they read as a rhythmic row rushing past (OutRun-style) rather
   * than random scatter. Far background trees are left as placed.
   */
  /**
   * Straight after a fork the side facing the other road is kept clear (both roads are on
   * screen side by side, so anything there would sit on or over the other road). The outer
   * side starts as open as the fork, and the new area grows in over ENTRY_RAMP.
   */
  private thinEntry(): void {
    if (!this.entrySide) return;
    const inner = -this.entrySide; // the side the other road is on
    const count = Math.min(this.segments.length, ENTRY_RAMP);
    for (let j = 0; j < count; j++) {
      const seg = this.segments[j];
      const t = j / ENTRY_RAMP;
      const tallChance = 0.04 + 0.96 * smoothstep((t - 0.1) / 0.9);
      const lowChance = 0.3 + 0.7 * t;
      seg.sprites = seg.sprites.filter((sp, k) => {
        if (Math.sign(sp.offset) === inner && j < ENTRY_INNER_CLEAR) return false;
        return rand(j * 7.7 + k * 3.1) < (LOW_PROPS.has(sp.kind) ? lowChance : tallChance);
      });
    }
  }

  /**
   * Music pickups: occasional straight rows of notes in one lane, evenly spaced, only on
   * straight road away from corners. Each row is all one kind (notes, or double notes), and some end in a
   * vinyl record. Rows are only placed where they fit whole: clear of the forks' split
   * roads and of the start and finish lines.
   */
  private placePickups(): void {
    const routeNo = ALL_ROUTES.indexOf(this.routeId);
    const n = this.segments.length;
    const lines = this.lineSprites.map((l) => l.index);
    const fits = (i: number, len: number): boolean => {
      if (i + len > n) return false;
      const padFrom = Math.max(0, i - PICKUP_STRAIGHT_PAD);
      const padTo = Math.min(n, i + len + PICKUP_STRAIGHT_PAD);
      for (let j = padFrom; j < padTo; j++) {
        if (Math.abs(this.segments[j].curve) > PICKUP_MAX_CURVE) return false;
      }
      for (let j = i; j < i + len; j++) {
        const seg = this.segments[j];
        if (seg.fork > 0) return false;
        if (this.finishIndex !== undefined && j > this.finishIndex) return false;
        if (lines.some((l) => Math.abs(j - l) < PICKUP_LINE_CLEAR)) return false;
      }
      return true;
    };
    const lanes = [-PICKUP_LANE_X, 0, PICKUP_LANE_X];
    let i = this.routeId === 'trunk' ? START_LINE_SEGMENT + PICKUP_LINE_CLEAR : PICKUP_BRANCH_CLEAR;
    while (i < n) {
      const r = (k: number): number => rand(routeNo * 977 + i * 1.37 + k * 7.1);
      let count = PICKUP_ROW_MIN + Math.floor(r(1) * (PICKUP_ROW_MAX - PICKUP_ROW_MIN + 1));
      let len = (count - 1) * PICKUP_SPACING + 1;
      while (count > PICKUP_ROW_MIN && !fits(i, len)) {
        count -= 1;
        len = (count - 1) * PICKUP_SPACING + 1;
      }
      if (!fits(i, len)) {
        i += PICKUP_RETRY_STEP;
        continue;
      }
      const x = lanes[Math.floor(r(3) * 3)];
      const rowKind: CollectibleKind = r(2) < PICKUP_DOUBLE_CHANCE ? 'doubleNote' : 'note';
      const endsInVinyl = r(6) < PICKUP_VINYL_CHANCE;
      for (let k = 0; k < count; k++) {
        const idx = i + k * PICKUP_SPACING;
        const kind = endsInVinyl && k === count - 1 ? 'vinyl' : rowKind;
        this.segments[idx].pickups.push({ id: routeNo * 1_000_000 + idx, kind, x });
      }
      const gapScale = roadDifficulty(this.routeId) > 0 ? HARD_ROAD_PICKUP_GAP : 1;
      i += len + Math.floor((PICKUP_GAP_MIN + r(7) * (PICKUP_GAP_MAX - PICKUP_GAP_MIN)) * gapScale);
    }

    // Into each road of the fork: plain notes for the easy one, double notes and a vinyl for the hard one
    const forkFrom = this.segments.findIndex((seg) => seg.fork >= FORK_NOTES_FROM);
    if (forkFrom < 0) return;
    for (let idx = forkFrom; idx < n; idx += FORK_NOTE_SPACING) {
      const x = FORK_SEPARATION * this.segments[idx].fork;
      const last = idx + FORK_NOTE_SPACING >= n;
      const id = routeNo * 1_000_000 + 500_000 + idx * 2;
      this.segments[idx].pickups.push({ id, kind: 'note', x: -x }, { id: id + 1, kind: last ? 'vinyl' : 'doubleNote', x });
    }
  }

  /**
   * Adds a second layer of scenery set well back from the road. Each zone reuses the props it
   * already has (so the theme holds together) and the kerbside rows stay as they were.
   * Forks are skipped: the other branch of the road runs through that space.
   */
  private addDeepScenery(spans: readonly ZoneSpan[] = this.spans): void {
    const NOT_DEEP = new Set<RoadsideSpriteKind>([
      'forkGantry', 'forkGantryForest', 'forkGantryBeach', 'forkGantryShore', 'forkGantryRuins', 'forkGantryWoods', 'forkGantryNeon', 'startBanner', 'finishBanner',
      'chevronLeft', 'chevronRight', 'billboardTurbo', 'billboardSynth', 'billboardBeach', 'column',
      'neonSignArcade', 'neonSignDisco', 'streetLight', 'lighthouse', 'sailboat', 'lifeguardTower',
      // Walls, fences and road-edge markers stay beside the road
      'drystoneWall', 'woodenFence', 'kirkstoneInn', 'lakesCottage', 'lakesBarn', 'lakesTerrace', 'waterfall', 'skiSign', 'outriggerCanoe',
      'terracottaWall', 'lemonGrove', 'soundBarrier', 'expresswayGantry', 'tollBooth', 'metroSign', 'sodiumLamp', 'routeSign',
    ]);
    const FORK_ZONES = new Set(['THE FORK', 'FOREST FORK', 'COAST FORK', 'SHORE FORK', 'RUINS FORK', 'WOODS FORK', 'NEON FORK']);
    const FOREST_ZONES = new Set(['BLOSSOM HILLS', 'AUTUMN ROADS', 'DEEP FOREST']);

    for (const span of spans) {
      if (FORK_ZONES.has(span.zone.name)) continue;
      const isForest = FOREST_ZONES.has(span.zone.name);
      // Forests keep full lush tree walls; other biomes stay spaced out so mountains & sky breathe
      const deepEvery = isForest ? 2 : 8;
      const nearest = isForest ? 3.2 : 3.9;
      const spread = isForest ? 3.6 : 4.4;
      const midEvery = isForest ? 4 : 14;
      const midPhase = isForest ? 1 : 5;
      const midChance = isForest ? 0.6 : 0.34;
      const pool: RoadsideSpriteKind[] = [];
      const low: RoadsideSpriteKind[] = [];
      for (let i = span.start; i < span.end; i++) {
        for (const sp of this.segments[i].sprites) {
          if (NOT_DEEP.has(sp.kind) || Math.abs(sp.offset) < 1.3) continue;
          pool.push(sp.kind);
          if (sp.kind === 'bush' || sp.kind === 'dryShrub') low.push(sp.kind);
        }
      }
      if (pool.length === 0) continue;

      for (let i = span.start; i < span.end; i++) {
        const seg = this.segments[i];
        if (seg.fork > 0) continue;
        if ((i - span.start) % deepEvery === 0) {
          let side: -1 | 1 = rand(i * 1.37) < 0.5 ? -1 : 1;
          // Never scatter land props out into the ocean/lake!
          if (seg.waterSide !== 0 && side === seg.waterSide) side = -side as -1 | 1;
          // Hillsides have their own trees and houses: just a few in front, so they can be seen
          let kind = pool[Math.floor(rand(i * 5.31) * pool.length)];
          // Leaning palms come in left and right versions: use the one for this side
          if (kind.startsWith('palmLeft') || kind.startsWith('palmRight')) {
            kind = kind.replace(/^palm(Left|Right)/, side < 0 ? 'palmLeft' : 'palmRight') as RoadsideSpriteKind;
          }
          if (!hasLand(span.zone.name, side) || rand(i * 9.77) < 0.2) {
            this.addSprite(i, {
              kind,
              offset: side * (nearest + rand(i * 7.13) * spread),
              scale: (isForest ? 1.25 : 1.2) + rand(i * 3.77) * (isForest ? 0.7 : 0.55),
            });
          }
        }
        if (low.length > 0 && (i - span.start) % midEvery === midPhase) {
          for (const side of [-1, 1] as const) {
            if (seg.waterSide !== 0 && side === seg.waterSide) continue;
            if (rand(i * 2.9 + side) < midChance) {
              this.addSprite(i, {
                kind: low[Math.floor(rand(i * 4.1 + side) * low.length)],
                offset: side * ((isForest ? 2.1 : 2.3) + rand(i * 6.2 + side) * 1.6),
                scale: (isForest ? 1 : 0.95) + rand(i * 8.4 + side) * (isForest ? 0.4 : 0.35),
              });
            }
          }
        }
      }
    }
  }

  /**
   * Cross-fades roadside scenery across internal biome boundaries so neighboring zones
   * mingle organically (e.g. pines meeting snow pines, surf palms meeting volcanic ferns)
   * instead of cutting off on a razor line.
   */
  private blendZoneScenery(spans: readonly ZoneSpan[]): void {
    const FORK_ZONES = new Set(['THE FORK', 'FOREST FORK', 'COAST FORK', 'SHORE FORK', 'RUINS FORK', 'WOODS FORK', 'NEON FORK']);
    const SKIP_MIX = new Set<RoadsideSpriteKind>([
      'forkGantry', 'forkGantryForest', 'forkGantryBeach', 'forkGantryShore', 'forkGantryRuins', 'forkGantryWoods', 'forkGantryNeon',
      'startBanner', 'finishBanner', 'expresswayGantry', 'chevronLeft', 'chevronRight', 'drystoneWall', 'woodenFence',
      'terracottaWall', 'soundBarrier', 'billboardTurbo', 'billboardSynth', 'billboardBeach',
    ]);
    const BLEND_HALF = 85;

    const collectPool = (span: ZoneSpan): RoadsideSpriteKind[] => {
      const pool: RoadsideSpriteKind[] = [];
      for (let i = span.start; i < span.end; i++) {
        for (const sp of this.segments[i].sprites) {
          if (SKIP_MIX.has(sp.kind) || Math.abs(sp.offset) < 1.35) continue;
          pool.push(sp.kind);
        }
      }
      return pool;
    };

    for (let idx = 1; idx < spans.length; idx++) {
      const a = spans[idx - 1];
      const b = spans[idx];
      if (a.zone.id === b.zone.id || FORK_ZONES.has(a.zone.name) || FORK_ZONES.has(b.zone.name)) continue;
      const poolA = collectPool(a);
      const poolB = collectPool(b);
      if (poolA.length === 0 || poolB.length === 0) continue;

      const seam = b.start;
      const lo = Math.max(a.start, seam - BLEND_HALF);
      const hi = Math.min(b.end, seam + BLEND_HALF);
      for (let i = lo; i < hi; i++) {
        const seg = this.segments[i];
        if (seg.fork > 0) continue;
        // Distance from seam: 0 at seam -> 1 at edge of blend window; max swap chance is 48% right at seam
        const dist = Math.abs(i - seam) / BLEND_HALF;
        const swapChance = 0.48 * (1 - smoothstep(dist));
        const donor = i < seam ? poolB : poolA;
        for (let k = 0; k < seg.sprites.length; k++) {
          const sp = seg.sprites[k];
          if (SKIP_MIX.has(sp.kind) || Math.abs(sp.offset) < 1.35) continue;
          if (seg.waterSide !== 0 && Math.sign(sp.offset) === seg.waterSide) continue;
          if (rand(i * 19.3 + k * 5.7) >= swapChance) continue;
          let picked = donor[Math.floor(rand(i * 13.7 + k * 9.1) * donor.length)];
          const side = sp.offset < 0 ? -1 : 1;
          if (picked.startsWith('palmLeft') || picked.startsWith('palmRight')) {
            picked = picked.replace(/^palm(Left|Right)/, side < 0 ? 'palmLeft' : 'palmRight') as RoadsideSpriteKind;
          }
          sp.kind = picked;
        }
      }
    }
  }

  private regularizeRoadsideTrees(): void {
    const NEAR_LIMIT = 2.35;
    // Forests keep dense roadside tree rows; other biomes keep an open OutRun cadence
    const FOREST_ZONES = new Set(['BLOSSOM HILLS', 'AUTUMN ROADS', 'DEEP FOREST']);
    const treeKinds = new Set<RoadsideSpriteKind>([
      'palmLeftUpright',
      'palmRightUpright',
      'palmLeftArch',
      'palmRightArch',
      'palmLeftOverhang',
      'palmRightOverhang',
      'pine',
      'snowPine',
      'cypress',
      'jacaranda',
      'banyan',
      'royalPalm',
      'fanPalm',
      'birch',
      'autumnMaple',
      'umbrellaPine',
      'oliveTree',
      'desertPalm',
    ]);
    // Beaches and forks keep their own looser layout
    const loose = (seg: RoadSegment | undefined): boolean => !seg || LOOSE_LAYOUT_ZONES.has(seg.zoneName);
    const canopyReach = (kind: RoadsideSpriteKind): number =>
      kind.endsWith('Overhang') ? 0.28 : kind.endsWith('Arch') ? 0.14 : 0;

    const moved: Array<{ index: number; sprite: RoadsideSprite; isForest: boolean }> = [];
    for (const seg of this.segments) {
      const isForest = FOREST_ZONES.has(seg.zoneName);
      seg.sprites = seg.sprites.filter((sprite) => {
        const isNearTree = !loose(seg) && treeKinds.has(sprite.kind) && Math.abs(sprite.offset) <= NEAR_LIMIT;
        if (isNearTree) moved.push({ index: seg.index, sprite, isForest });
        return !isNearTree;
      });
    }

    const taken = new Set<string>();
    for (const { index, sprite, isForest } of moved) {
      const spacing = isForest ? 6 : 12;
      const nearLane = isForest ? 1.5 : 1.6;
      const nearScale = isForest ? 1.2 : 1.18;
      const side = sprite.offset < 0 ? -1 : 1;
      const phase = side < 0 ? 0 : spacing / 2;
      const slot = Math.round((index - phase) / spacing) * spacing + phase;
      const key = `${side}:${slot}`;
      if (taken.has(key) || slot < 0 || slot >= this.segments.length || loose(this.segments[slot])) continue;
      taken.add(key);
      this.addSprite(slot, {
        kind: sprite.kind,
        offset: side * (nearLane + canopyReach(sprite.kind)),
        scale: nearScale,
      });
    }
  }
}

/** A course to build: the hand-made one in course.ts, or one generated for a song */
export interface CourseLayout {
  /** Steps for every route in the tree (see ROUTE_TREE) */
  routes: Record<RouteId, CourseStep[]>;
  /** Song courses: where each finish line starts out, and how far it may move */
  finish?: Partial<Record<RouteId, { expected: number; min: number; max: number }>>;
}

/** Builds a course: start -> shared road -> fork -> fork -> one of four finishes. */
export const buildTrack = (course: CourseLayout): Track => runNow(buildRoad(course));

/** buildTrack a piece at a time (see slices.ts) */
export function* buildRoad(course: CourseLayout): Generator<void, Track> {
  const builders = {} as Record<RouteId, TrackBuilder>;
  const parent: Track['parent'] = {};
  const depth = { trunk: 0 } as Record<RouteId, number>;

  builders.trunk = new TrackBuilder('trunk', 0).addSteps(course.routes.trunk);
  builders.trunk.markLine(START_LINE_SEGMENT, 'startBanner');
  // Parents first: each child starts at its parent's end height and peels off its side
  for (const id of ALL_ROUTES) {
    const kids = ROUTE_TREE[id];
    if (!kids) continue;
    const y = builders[id].currentY();
    for (const [child, side] of [
      [kids.left, -1],
      [kids.right, 1],
    ] as const) {
      builders[child] = new TrackBuilder(child, y).addSteps(course.routes[child])
        .peelFrom(side, builders[id].lastSegment());
      parent[child] = id;
      depth[child] = depth[id] + 1;
      yield;
    }
  }

  const routes = {} as Record<RouteId, Route>;
  for (const id of ALL_ROUTES) {
    const kids = ROUTE_TREE[id];
    if (kids) builders[id].paintForkVerges(builders[kids.left].entryGround(), builders[kids.right].entryGround());
    routes[id] = builders[id].build();
    // Mark the entry gate of every post-fork stage with a checkpoint hologram
    if (id !== 'trunk') {
      if (routes[id].segments[0]) routes[id].segments[0].checkpoint = true;
    }
    yield;
  }
  const offset = { trunk: 0 } as Record<RouteId, number>;
  for (const id of ALL_ROUTES) {
    const p = parent[id];
    if (p) offset[id] = offset[p] + routes[p].segments.length;
  }

  const track: Track = { routes, children: { ...ROUTE_TREE }, parent, offset, depth };

  // Song courses: each finish line starts at the expected arrival point and may move
  for (const id of FINISH_ROUTES) {
    const plan = course.finish?.[id];
    if (!plan) continue;
    const route = track.routes[id];
    route.finishRange = [plan.min, plan.max];
    moveFinishLine(route, plan.expected);
  }
  for (const id of ALL_ROUTES) {
    const route = routes[id];
    const end = route.finishRange?.[0] ?? route.finishIndex ?? (route.segments.length - FORK_LENGTH);
    stageLandmark(route, end, roadDifficulty(id));
    // After a fork, the other road runs alongside for a while
    const siblings = track.children[parent[id] ?? id];
    installSides(route, !parent[id] || !siblings ? 0 : siblings.left === id ? 1 : -1);
    yield;
    installSea(route);
    yield;
  }
  return track;
}

/** The hand-made course from course.ts */
export function buildDemoTrack(): Track {
  const track = buildTrack({ routes: COURSE });
  installCoastPrototype(track.routes.coast);
  return track;
}

/**
 * Builds a linear, single-path 3-act Arcade Course (no forks) with 2 mid-course physical
 * checkpoint holograms + overhead checkpoint gantries and a full checkered finish line.
 */
export function buildArcadeCourseTrack(course: ArcadeCourseDef): Track {
  const builder = new TrackBuilder('trunk', 0);
  // Clean starting straight in Act 1's signature biome, long enough to see all of its gateway
  builder.addSteps([{ type: 'section', zone: course.acts[0].zone, enter: 0, hold: GATE_AT + 20, leave: 0, curve: 0, hill: 0 }]);
  builder.markLine(START_LINE_SEGMENT, 'startBanner');

  const checkpoints: number[] = [];
  for (let a = 0; a < course.acts.length; a++) {
    const act = course.acts[a];
    builder.addSteps(expandArcadeActSteps(course, a));
    if (a < course.acts.length - 1) {
      // Clean high-speed straight leading into the checkpoint gantry
      builder.addSteps([{ type: 'section', zone: act.zone, enter: 20, hold: 50, leave: 20, curve: 0, hill: 0 }]);
      const cpIdx = builder.length();
      checkpoints.push(cpIdx);
    }
  }
  const lastZone = course.acts[course.acts.length - 1].zone;
  builder.addSteps([{ type: 'finish', zone: lastZone, lead: 120, runoff: 420 }]);

  const route = builder.build();
  for (const cp of checkpoints) {
    if (route.segments[cp]) route.segments[cp].checkpoint = true;
    // Overhead gantry right on the checkpoint line for clear sightlines
    route.segments[cp]?.sprites.push({ kind: 'expresswayGantry', offset: 0, scale: 1 });
  }
  stageGate(route, course.id);
  installSides(route);
  installValley(route);
  installTunnels(route, [0, ...checkpoints].map((from, i) => [from, checkpoints[i] ?? route.finishIndex ?? route.segments.length] as const));
  installSea(route);
  // Install coastal cliffs terrain prototype if the course uses Coast Highway
  if (course.acts.some((a) => a.zone === 'coastHighway')) {
    installCoastPrototype(route);
  }

  const routes = {} as Record<RouteId, Route>;
  const offset = {} as Record<RouteId, number>;
  const depth = {} as Record<RouteId, number>;
  for (const id of ALL_ROUTES) {
    routes[id] = route;
    offset[id] = 0;
    depth[id] = 0;
  }

  return {
    routes,
    children: {},
    parent: {},
    offset,
    depth,
    arcadeCourse: {
      id: course.id,
      name: course.name,
      subtitle: course.subtitle,
      stars: course.stars,
      difficulty: course.difficulty,
      accent: course.accent,
      lightingArc: course.lightingArc,
      trafficProfile: course.trafficProfile,
      checkpoints,
      stageNames: course.acts.map((a) => a.title),
    },
  };
}

/**
 * Moves a branch's finish line (chequered line and banner) to another segment, within its
 * allowed range. Song courses use it to put the line where the par driver is when the song
 * ends (see setParFinish).
 */
export function moveFinishLine(route: Route, index: number): void {
  const [min, max] = route.finishRange ?? [0, route.segments.length - 2];
  const target = Math.round(Math.min(max, Math.max(min, index)));
  const old = route.finishIndex;
  if (old === target) return;
  if (old !== undefined) {
    for (const i of [old, old + 1]) {
      const seg = route.segments[i];
      if (seg) seg.checker = false;
    }
    const seg = route.segments[old];
    if (seg) seg.sprites = seg.sprites.filter((sp) => sp.kind !== 'finishBanner');
  }
  for (const i of [target, target + 1]) {
    const seg = route.segments[i];
    if (seg) seg.checker = true;
  }
  route.segments[target]?.sprites.push({ kind: 'finishBanner', offset: 0, scale: 1 });
  route.finishIndex = target;
}

/**
 * Straightens and levels the road around a finish line put down in the middle of it: bends and
 * hills ease out on the way up to the line, and back in once the car's out of sight (see finish.ts).
 */
function straightenFinish(route: Route, finish: number): void {
  const { segments } = route;
  const ease = (t: number): number => {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
  };
  const from = Math.max(1, finish - 110);
  let y = segments[from].p1.world.y;
  for (let i = from; i < segments.length; i++) {
    const seg = segments[i];
    const keep = Math.max(1 - ease((i - from) / 80), ease((i - finish - 330) / 70));
    const rise = (seg.p2.world.y - seg.p1.world.y) * keep;
    seg.p1.world.y = y;
    y += rise;
    seg.p2.world.y = y;
    seg.curve *= keep;
    if (keep < 0.5) seg.sprites = seg.sprites.filter((s) => s.kind !== 'chevronLeft' && s.kind !== 'chevronRight');
  }
}

/**
 * Fixes a song course's finish line for the race: moves it to `index`, on a straight, and clears
 * the music pickups beyond it (the road was built, pickups and all, out to the furthest the finish
 * could be).
 */
export function setParFinish(route: Route, index: number): void {
  moveFinishLine(route, index);
  const finish = route.finishIndex ?? route.segments.length;
  straightenFinish(route, finish);
  for (let i = finish; i < route.segments.length; i++) route.segments[i].pickups = [];
}
