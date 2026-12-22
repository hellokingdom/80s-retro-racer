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
import { stageLandmark } from './routeLandmarks';
import { easeIn, easeInOut, easeOut } from './projection';
import { ALL_ROUTES, FINISH_ROUTES, ROUTE_TREE, roadDifficulty } from './route';
import { COURSE, START_LINE_SEGMENT } from './course';
import type { CourseStep, ForkKind } from './course';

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
  | 'forestApproach'
  | 'coastApproach'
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
  | 'kirkstonePass';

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
    grassLight: '#22616b',
    grassDark: '#1b4f58',
  },
  palmCanopy: {
    id: 'palmCanopy',
    name: 'PALM CANOPY',
    grassLight: '#1c6154',
    grassDark: '#154d43',
  },
  neonCorridor: {
    id: 'neonCorridor',
    name: 'NEON CAUSEWAY',
    grassLight: '#164559',
    grassDark: '#103547',
  },
  blossomHills: {
    id: 'blossomHills',
    name: 'BLOSSOM HILLS',
    grassLight: '#1c5e45',
    grassDark: '#154b37',
  },
  autumnRoad: {
    id: 'autumnRoad',
    name: 'AUTUMN ROADS',
    grassLight: '#5a4526',
    grassDark: '#4a381f',
  },
  cypressCanyon: {
    id: 'cypressCanyon',
    name: 'CYPRESS RIDGE',
    grassLight: '#144a3f',
    grassDark: '#0f3a31',
  },
  midtownStrip: {
    id: 'midtownStrip',
    name: 'MIDTOWN STRIP',
    grassLight: '#21415c',
    grassDark: '#183248',
  },
  sunsetPromenade: {
    id: 'sunsetPromenade',
    name: 'SUNSET PROMENADE',
    grassLight: '#1f5a63',
    grassDark: '#184850',
  },
  fork: {
    id: 'fork',
    name: 'THE FORK',
    grassLight: '#1d5a4a',
    grassDark: '#174a3c',
  },
  deepForest: {
    id: 'deepForest',
    name: 'DEEP FOREST',
    grassLight: '#0e3a26',
    grassDark: '#0a2c1d',
    foggy: true,
  },
  miamiBeach: {
    id: 'miamiBeach',
    name: 'MIAMI BEACH',
    grassLight: '#ecd092',
    grassDark: '#dfc07f',
    waterSide: 1,
  },
  forestFork: {
    id: 'forestFork',
    name: 'FOREST FORK',
    grassLight: '#2f5e3a',
    grassDark: '#264f30',
  },
  beachFork: {
    id: 'beachFork',
    name: 'COAST FORK',
    grassLight: '#e3c486',
    grassDark: '#d6b576',
    waterSide: 1,
  },
  shoreFork: {
    id: 'shoreFork',
    name: 'SHORE FORK',
    grassLight: '#dcb878',
    grassDark: '#cfa96a',
    waterSide: 1,
  },
  ruinsFork: {
    id: 'ruinsFork',
    name: 'RUINS FORK',
    grassLight: '#5f6b3a',
    grassDark: '#525c31',
  },
  woodsFork: {
    id: 'woodsFork',
    name: 'WOODS FORK',
    grassLight: '#0e3a26',
    grassDark: '#0a2c1d',
  },
  neonFork: {
    id: 'neonFork',
    name: 'NEON FORK',
    grassLight: '#1d1838',
    grassDark: '#16122c',
  },
  boardwalk: {
    id: 'boardwalk',
    name: 'BOARDWALK',
    grassLight: '#efd3a0',
    grassDark: '#e2c38c',
    waterSide: 1,
  },
  coastHighway: {
    id: 'coastHighway',
    name: 'COAST HIGHWAY',
    grassLight: '#7a9a52',
    grassDark: '#6b8a46',
    waterSide: 1,
    waterEdge: 2.8,
  },
  surfBeach: {
    id: 'surfBeach',
    name: 'SURF COAST',
    grassLight: '#f2dca6',
    grassDark: '#e5cb92',
    waterSide: 1,
  },
  desert: {
    id: 'desert',
    name: 'DESERT HIGHWAY',
    grassLight: '#d79a55',
    grassDark: '#c88a47',
  },
  patterdale: {
    id: 'patterdale',
    name: 'PATTERDALE',
    grassLight: '#3f6b3a',
    grassDark: '#345c30',
    // Ullswater on the left
    waterSide: -1,
    waterEdge: 3.4,
  },
  kirkstonePass: {
    id: 'kirkstonePass',
    name: 'KIRKSTONE PASS',
    grassLight: '#5d6b47',
    grassDark: '#515e3e',
  },
  egyptValley: {
    id: 'egyptValley',
    name: 'VALLEY OF KINGS',
    grassLight: '#e2ad62',
    grassDark: '#d39d55',
  },
  neonCity: {
    id: 'neonCity',
    name: 'NEON CITY',
    grassLight: '#1d1838',
    grassDark: '#16122c',
  },
  ancientRuins: {
    id: 'ancientRuins',
    name: 'ANCIENT RUINS',
    grassLight: '#5f6b3a',
    grassDark: '#525c31',
  },
  forestApproach: {
    id: 'forestApproach',
    name: 'FOREST ROAD',
    grassLight: '#1c5e45',
    grassDark: '#154b37',
  },
  coastApproach: {
    id: 'coastApproach',
    name: 'COAST ROAD',
    grassLight: '#ecd092',
    grassDark: '#dfc07f',
  },
};

/** Section shape: [enter, hold, leave, curve, hillDelta] */
type SectionShape = [number, number, number, number, number];

/** Ground colour stops for an approach road: fork -> open midpoint -> next biome */
interface ApproachStyle {
  midLight: string;
  midDark: string;
  toLight: string;
  toDark: string;
}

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
/** Three-stop colour blend: a at t=0, b at t=0.5, c at t=1 */
const mix3 = (a: string, b: string, c: string, t: number): string =>
  t < 0.5 ? mixHex(a, b, t * 2) : mixHex(b, c, (t - 0.5) * 2);

/** Zones that keep their own loose tree layout (not snapped into even rows) */
const LOOSE_LAYOUT_ZONES = new Set([
  'MIAMI BEACH',
  'BOARDWALK',
  'SURF COAST',
  'COAST HIGHWAY',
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

/** The fork zone (ground colour, signs, scenery) for each kind of fork */
const FORK_ZONE_OF_KIND: Partial<Record<ForkKind, ZoneId>> = {
  forest: 'forestFork',
  beach: 'beachFork',
  shore: 'shoreFork',
  ruins: 'ruinsFork',
  woods: 'woodsFork',
  neon: 'neonFork',
};
/** After a fork: segments over which full-height scenery fades in, and how long the side
 * facing the other road stays clear (the other road is drawn beside you for ~380) */
const ENTRY_RAMP = 500;
const ENTRY_INNER_CLEAR = 460;
/** After a fork: ground colour and sea blend from the fork into the new area over this many segments */
const ENTRY_BLEND = 450;
/** After a fork: the first bend fades in over this many segments, so the road leaves the fork in a smooth curve */
const ENTRY_CURVE_EASE = 220;
/** Inside a route: ground colour cross-fades over this many segments either side of an area change */
const ZONE_BLEND = 80;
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

/** Fork geometry (segments) */
const FORK_LENGTH = 450;
/** The single road stays whole for this long, then splits smoothly over FORK_SPLIT_LENGTH */
const FORK_WHOLE_LENGTH = 60;
const FORK_SPLIT_LENGTH = 340;
/** Each branch starts centred on its own fork road, then eases to the centre line. Long and
 * gentle, because this sideways shift shows on screen as a straight diagonal, not a curve. */
const BRANCH_PEEL_LENGTH = 500;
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

class TrackBuilder {
  private readonly segments: RoadSegment[] = [];
  private readonly spans: ZoneSpan[] = [];
  private readonly lineSprites: Array<{ index: number; banner: 'startBanner' | 'finishBanner' }> = [];
  private finishIndex?: number;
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
   * Long fork approach: one straight road that gradually splits into two diverging roads.
   */
  addForkZone(kind: ForkKind = 'main'): this {
    const startIdx = this.segments.length;
    const zone: ZoneId =
      FORK_ZONE_OF_KIND[kind] ?? 'fork';
    this.addSection(zone, 0, FORK_LENGTH, 0, 0, 0);
    for (let j = 0; j < FORK_LENGTH; j++) {
      const seg = this.segments[startIdx + j];
      seg.fork = smoothstep((j - FORK_WHOLE_LENGTH) / FORK_SPLIT_LENGTH);
      // Keep the sea clear of the right-hand road as the roads split
      if (seg.waterSide) seg.waterEdge += seg.fork * FORK_SEPARATION;
    }
    return this;
  }

  /**
   * Branch starts centred on its own fork road (`side` -1 left / +1 right), then eases in.
   * The first bend fades in so the road leaves the fork in a smooth curve, and `from` (the
   * parent fork's last segment) is used to blend the ground and sea into the new area.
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
    for (let j = 0; j < Math.min(ENTRY_CURVE_EASE, this.segments.length); j++) {
      this.segments[j].curve *= smoothstep(j / ENTRY_CURVE_EASE);
    }
    return this;
  }

  /**
   * Blends the start of a branch out of its parent's fork: ground colour fades from the
   * fork's verge into this area's, and the sea carries on from where it was at the fork,
   * then closes in to this area's shoreline or recedes out of sight.
   */
  private blendEntry(): void {
    const from = this.entryFrom;
    if (!from || !this.entrySide) return;
    // Parent sea edge, measured from this road's centre (it sits to one side of the fork's centre)
    const fromEdge = from.waterSide
      ? from.waterEdge - from.waterSide * this.entrySide * FORK_SEPARATION
      : FAR_SEA_EDGE;
    const count = Math.min(ENTRY_BLEND, this.segments.length);
    for (let j = 0; j < count; j++) {
      const seg = this.segments[j];
      const t = smoothstep(j / count);
      seg.grassLight = mixHex(from.grassLight, seg.grassLight, t);
      seg.grassDark = mixHex(from.grassDark, seg.grassDark, t);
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

  /**
   * Quiet road straight after the fork: scenery starts sparse and fills in, and the
   * ground colour blends from the fork's verge, through an open midpoint, into the
   * next biome's colour. Built as one zone span so scenery density follows the whole length.
   */
  addApproach(zoneId: ZoneId, shapes: SectionShape[], style: ApproachStyle): this {
    const startIdx = this.segments.length;
    const spanCount = this.spans.length;
    for (const [enter, hold, leave, curve, hill] of shapes) {
      this.addSection(zoneId, enter, hold, leave, curve, hill);
    }
    this.spans.splice(spanCount);
    this.spans.push({ zone: ZONES[zoneId], start: startIdx, end: this.segments.length });

    const from = ZONES.fork;
    const len = this.segments.length - startIdx;
    for (let j = 0; j < len; j++) {
      const seg = this.segments[startIdx + j];
      const t = smoothstep(j / len);
      seg.grassLight = mix3(from.grassLight, style.midLight, style.toLight, t);
      seg.grassDark = mix3(from.grassDark, style.midDark, style.toDark, t);
    }
    return this;
  }

  /** Sea comes into view from far off and closes in on the road over the given segment range. */
  bringInSea(side: -1 | 1, fromIdx: number, toIdx: number, farEdge: number): this {
    for (let i = fromIdx; i < this.segments.length; i++) {
      const seg = this.segments[i];
      seg.waterSide = side;
      const t = smoothstep((i - fromIdx) / Math.max(1, toIdx - fromIdx));
      seg.waterEdge = farEdge + (SEA_EDGE - farEdge) * t;
    }
    return this;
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
      case 'neonFork':
        return { kind: 'bush', offset: 0, scale: 1.05 };
      case 'shoreFork':
        // Left inland through the autumn trees, right down to the surf
        return side < 0
          ? { kind: 'bush', offset: 0, scale: 1.1 }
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
        // South Beach Art Deco hotel strip: dense pastel hotels/clubs + neat cypresses & palms
        const facades: RoadsideSpriteKind[] = ['miamiHotel', 'miamiClub', 'miamiTower'];
        for (let i = start + 8; i < end - 14; i++) {
          if ((i - start) % 9 === 0) {
            const leftKind = facades[Math.floor((i - start) / 9) % facades.length];
            const rightKind = facades[(Math.floor((i - start) / 9) + 1) % facades.length];
            this.addSprite(i, {
              kind: leftKind,
              offset: -(2.45 + rand(i * 2.1) * 0.35),
              scale: leftKind === 'miamiTower' ? 1.9 : 1.72,
            });
            this.addSprite(i + 4, {
              kind: rightKind,
              offset: 2.45 + rand(i * 3.3) * 0.35,
              scale: rightKind === 'miamiTower' ? 1.9 : 1.72,
            });
          }
          // Boulevard rhythm: royal palms alternating with coconut palms, spaced out so the
          // hotels show between them
          if ((i - start) % 7 === 0) {
            const royal = (i - start) % 14 === 7;
            if (royal) {
              this.addSprite(i, { kind: 'royalPalm', offset: -1.55, scale: 1.25 + rand(i * 5.1) * 0.2 });
              this.addSprite(i, { kind: 'royalPalm', offset: 1.55, scale: 1.25 + rand(i * 6.3) * 0.2 });
            } else {
              const pL = this.pickPalm(-1, i * 2.7);
              const pR = this.pickPalm(1, i * 3.9);
              this.addSprite(i, { kind: pL.kind, offset: -(1.48 + pL.extraOffset), scale: 1.15 + rand(i * 4.1) * 0.55 });
              this.addSprite(i, { kind: pR.kind, offset: 1.48 + pR.extraOffset, scale: 1.15 + rand(i * 5.7) * 0.55 });
            }
          }
          if ((i - start) % 6 === 2) {
            this.addSprite(i, { kind: 'bush', offset: -1.42, scale: 0.95 });
            this.addSprite(i, { kind: 'bush', offset: 1.42, scale: 0.95 });
          }
        }
        // Clean highway exit row of 4 advertising boardings right as you leave Ocean Drive
        this.addBillboardRow(end - 18, 4, 4, 1, 1.54, 1.28);
        break;
      }

      case 'palmCanopy': {
        // Tropical palm grove: overhanging coconut palms mixed with fan and royal palms
        for (let i = start; i < end; i++) {
          if ((i - start) % 3 === 0) {
            const mix = rand(i * 1.9);
            if (mix < 0.3) {
              const side: -1 | 1 = (i - start) % 6 === 0 ? -1 : 1;
              this.addSprite(i, {
                kind: mix < 0.15 ? 'fanPalm' : 'royalPalm',
                offset: side * (1.6 + rand(i * 2.1) * 0.6),
                scale: 1.2 + rand(i * 2.7) * 0.3,
              });
              continue;
            }
            const pL = this.pickPalm(-1, i * 2.3, true);
            const pR = this.pickPalm(1, i * 3.1 + 11, true);
            this.addSprite(i, {
              kind: pL.kind,
              offset: -(1.38 + pL.extraOffset + rand(i * 4.3) * 0.45),
              scale: 0.95 + rand(i * 5.1) * 1.05,
            });
            this.addSprite(i, {
              kind: pR.kind,
              offset: 1.38 + pR.extraOffset + rand(i * 6.7) * 0.45,
              scale: 0.95 + rand(i * 7.3) * 1.05,
            });
          }
          // Deep background palm forest for rich coastal canopy depth
          if ((i - start) % 6 === 1) {
            const side: -1 | 1 = (i - start) % 6 === 1 ? -1 : 1;
            const deep = this.pickPalm(side, i * 8.9 + 19, true);
            this.addSprite(i, {
              kind: deep.kind,
              offset: side * (2.5 + rand(i * 9.7) * 1.8),
              scale: 1.15 + rand(i * 10.3) * 0.95,
            });
          }
          if ((i - start) % 5 === 0) {
            this.addSprite(i, { kind: 'bush', offset: -(1.42 + rand(i * 11.1) * 0.35), scale: 1.05 });
            this.addSprite(i, { kind: 'bush', offset: 1.42 + rand(i * 12.3) * 0.35, scale: 1.05 });
          }
        }
        break;
      }

      case 'neonCorridor': {
        // Open coastal causeway featuring deliberate rows of advertising boardings & neon pillars
        this.addBillboardRow(start + 6, 5, 4, -1, 1.54, 1.3);
        // Clean open stretch in the middle, then a second billboard row on the opposite side!
        if (len > 42) {
          this.addBillboardRow(start + Math.floor(len * 0.52), 5, 4, 1, 1.54, 1.3);
        }

        for (let i = start; i < end; i++) {
          if ((i - start) % 10 === 0) {
            this.addSprite(i, { kind: 'column', offset: -1.36, scale: 1.1 });
            this.addSprite(i, { kind: 'column', offset: 1.36, scale: 1.1 });
          }
          // Sparse distant skyline palms far back so the sunset & neon signs command the horizon
          if ((i - start) % 7 === 3) {
            const side: -1 | 1 = (i - start) % 14 === 3 ? -1 : 1;
            const p = this.pickPalm(side, i * 4.7);
            this.addSprite(i, {
              kind: p.kind,
              offset: side * (2.9 + rand(i * 5.9) * 1.5),
              scale: 1.2 + rand(i * 6.3) * 0.7,
            });
          }
        }
        break;
      }

      case 'blossomHills': {
        // Mixed biome: flowering magenta jacarandas growing among green banyans, pines and birches
        for (let i = start; i < end; i++) {
          if ((i - start) % 3 === 0) {
            // Mixed biome: blossom trees among ordinary green ones
            const blossom = (r: number): RoadsideSpriteKind =>
              r < 0.35 ? 'jacaranda' : r < 0.55 ? 'banyan' : r < 0.75 ? 'pine' : r < 0.9 ? 'birch' : 'umbrellaPine';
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
          if ((i - start) % 4 === 2) {
            const side: -1 | 1 = (i - start) % 8 === 2 ? -1 : 1;
            const r = rand(i * 8.3);
            const kind: RoadsideSpriteKind = r < 0.3 ? 'banyan' : r < 0.6 ? 'jacaranda' : r < 0.8 ? 'pine' : 'umbrellaPine';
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
        // Autumn biome: every tree (the sprites switch to their autumn colours here) in rows
        // by the road, with a deeper wall of maples, pines and birches behind
        for (let i = start; i < end; i++) {
          if ((i - start) % 3 === 0) {
            const tree = (r: number): RoadsideSpriteKind =>
              r < 0.4 ? 'autumnMaple' : r < 0.6 ? 'birch' : r < 0.8 ? 'pine' : r < 0.92 ? 'umbrellaPine' : 'banyan';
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
          if ((i - start) % 4 === 2) {
            const side: -1 | 1 = (i - start) % 8 === 2 ? -1 : 1;
            const r = rand(i * 8.9);
            this.addSprite(i, {
              kind: r < 0.5 ? 'autumnMaple' : r < 0.75 ? 'pine' : 'birch',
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
        // Fast downhill evergreen ridge — dense pines & slender Italian cypresses
        for (let i = start; i < end; i++) {
          if ((i - start) % 2 === 0) {
            const ridge = (r: number): RoadsideSpriteKind =>
              r < 0.45 ? 'pine' : r < 0.75 ? 'cypress' : r < 0.9 ? 'birch' : 'umbrellaPine';
            const leftKind = ridge(rand(i * 3.3));
            const rightKind = ridge(rand(i * 4.1 + 7));
            this.addSprite(i, {
              kind: leftKind,
              offset: -(1.5 + rand(i * 5.7) * 0.65),
              scale: 1.3 + rand(i * 6.9) * 0.7,
            });
            this.addSprite(i, {
              kind: rightKind,
              offset: 1.5 + rand(i * 7.3) * 0.65,
              scale: 1.3 + rand(i * 8.1) * 0.7,
            });
          }
          // Deep hillside forest wall
          if ((i - start) % 3 === 1) {
            const side: -1 | 1 = (i - start) % 6 === 1 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 9.3) < 0.65 ? 'pine' : 'cypress',
              offset: side * (2.65 + rand(i * 10.1) * 1.85),
              scale: 1.65 + rand(i * 11.3) * 0.6,
            });
          }
        }
        // Short 3-billboard row near the bottom of the hill announcing Midtown Strip!
        this.addBillboardRow(end - 16, 3, 4, -1, 1.56, 1.25);
        break;
      }

      case 'midtownStrip': {
        // Dense neon Miami waterfront high-rises & beach clubs on both sides
        const facades: RoadsideSpriteKind[] = ['miamiTower', 'miamiClub', 'miamiHotel'];
        for (let i = start + 4; i < end - 4; i++) {
          if ((i - start) % 8 === 0) {
            const kL = facades[Math.floor((i - start) / 8) % facades.length];
            const kR = facades[(Math.floor((i - start) / 8) + 2) % facades.length];
            this.addSprite(i, {
              kind: kL,
              offset: -(2.35 + rand(i * 2.7) * 0.35),
              scale: kL === 'miamiTower' ? 2.0 : 1.72,
            });
            this.addSprite(i + 3, {
              kind: kR,
              offset: 2.35 + rand(i * 3.5) * 0.35,
              scale: kR === 'miamiTower' ? 2.0 : 1.72,
            });
          }
          if ((i - start) % 8 === 2) {
            this.addSprite(i, { kind: 'royalPalm', offset: -1.52, scale: 1.25 + rand(i * 4.9) * 0.2 });
            this.addSprite(i, { kind: 'royalPalm', offset: 1.52, scale: 1.25 + rand(i * 5.7) * 0.2 });
          }
          if ((i - start) % 12 === 0) {
            this.addSprite(i, { kind: 'column', offset: -1.36, scale: 1.1 });
            this.addSprite(i, { kind: 'column', offset: 1.36, scale: 1.1 });
          }
        }
        break;
      }

      case 'sunsetPromenade': {
        // Open oceanfront finish straight: overhanging palms on ocean side (right), hotels + jacarandas on city side (left)
        this.addBillboardRow(start + 6, 4, 4, -1, 1.56, 1.26);

        for (let i = start; i < end; i++) {
          // Ocean side (RIGHT): rhythmic overhanging sunset palms + tropical shrubs
          if ((i - start) % 3 === 0) {
            const pR = this.pickPalm(1, i * 3.1, true);
            this.addSprite(i, {
              kind: pR.kind,
              offset: 1.44 + pR.extraOffset + rand(i * 4.3) * 0.35,
              scale: 1.05 + rand(i * 5.1) * 0.85,
            });
          }
          // City side (LEFT): pastel hotels set back behind flowering jacarandas (after the billboard row ends)
          if (i >= start + 22) {
            if ((i - start) % 12 === 0) {
              this.addSprite(i, {
                kind: (i - start) % 24 === 0 ? 'miamiHotel' : 'miamiClub',
                offset: -2.65,
                scale: 1.75,
              });
            }
            if ((i - start) % 5 === 1) {
              this.addSprite(i, {
                kind: rand(i * 6.7) < 0.65 ? 'jacaranda' : 'banyan',
                offset: -(1.62 + rand(i * 7.3) * 0.35),
                scale: 1.3 + rand(i * 8.1) * 0.4,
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
        // Between biomes: only basic low scenery by the road so the split reads clearly,
        // with the big signs overhead saying where each side goes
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
        for (let i = start; i < end; i++) {
          const local = i - start;
          const split = FORK_SEPARATION * this.segments[i].fork;
          if (local === 40 || local === 220 || local === 380) {
            this.addSprite(i, { kind: gantry, offset: 0, scale: 1 });
          }
          for (const side of [-1, 1] as const) {
            const edge = 1.4 + split; // just outside the outer road's kerb
            if (local % 3 === (side < 0 ? 0 : 1)) {
              const low = this.forkLowProp(zone.id, side, i);
              this.addSprite(i, { ...low, offset: side * (edge + 0.1 + rand(i * 3.1 + side) * 0.8) });
            }
          }
          // Low scrub on the island once there's room between the two roads
          if (split > 1.6 && local % 5 === 0) {
            this.addSprite(i, { kind: ISLAND_SCRUB[zone.id] ?? 'dryShrub', offset: 0, scale: 1 });
          }
        }
        break;
      }

      case 'desert': {
        // Open sand: saguaros along the verge, red-rock mesas on the skyline, dry scrub
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 4 === 0) {
            const side: -1 | 1 = local % 8 === 0 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 1.3) < 0.3 ? 'joshuaTree' : 'cactus',
              offset: side * (1.6 + rand(i * 2.3) * 0.9),
              scale: 1.3 + rand(i * 3.1) * 0.5,
            });
          }
          if (local % 22 === 7) {
            const side: -1 | 1 = rand(i * 4.7) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: 'mesa',
              offset: side * (6 + rand(i * 5.3) * 4),
              scale: 2.2 + rand(i * 6.1) * 0.8,
            });
          }
          if (local % 5 === 2) {
            const side: -1 | 1 = rand(i * 7.9) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'dryShrub', offset: side * (1.45 + rand(i * 8.3) * 1.2), scale: 1.1 });
          }
        }
        break;
      }

      case 'patterdale': {
        // Patterdale by Ullswater: the lake on the left behind a dry-stone wall, fields on the
        // right behind walls and post and rail fences, oaks and birches, Herdwicks grazing,
        // bracken, a waterfall coming off the fellside, and the fells all round
        for (let i = start; i < end; i++) {
          const local = i - start;
          // Lakeside wall all the way along (a piece every segment, so it runs unbroken)
          this.addSprite(i, { kind: 'drystoneWall', offset: -1.45, scale: 1.15 });
          // Field side: stretches of wall, then fence
          const fence = Math.floor(local / 40) % 2 === 1;
          this.addSprite(i, { kind: fence ? 'woodenFence' : 'drystoneWall', offset: 1.45, scale: 1.15 });
          // Trees: oaks (umbrella pines read as oaks), birches and the odd pine
          if (local % 5 === 2) {
            const r = rand(i * 2.3);
            const kind: RoadsideSpriteKind = r < 0.45 ? 'umbrellaPine' : r < 0.8 ? 'birch' : 'pine';
            this.addSprite(i, { kind, offset: 2.2 + rand(i * 2.9) * 1.6, scale: 1.2 + rand(i * 3.1) * 0.4 });
          }
          if (local % 11 === 6) {
            this.addSprite(i, { kind: 'birch', offset: -(2.1 + rand(i * 3.7) * 0.6), scale: 1.15 });
          }
          // Sheep in the fields, bracken on the verges
          if (local % 9 === 3) this.addSprite(i, { kind: 'herdwick', offset: 1.9 + rand(i * 4.3) * 1.6, scale: 1 });
          if (local % 4 === 1) {
            const side: -1 | 1 = rand(i * 5.1) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'bracken', offset: side * (1.62 + rand(i * 5.7) * 0.5), scale: 1 });
          }
          // A waterfall off the fellside now and then, crags above the fields
          if (local % 48 === 20) this.addSprite(i, { kind: 'waterfall', offset: 3.6 + rand(i * 6.3) * 1.2, scale: 1.4 });
          if (local % 16 === 10) this.addSprite(i, { kind: 'crag', offset: 3.4 + rand(i * 6.9) * 1.4, scale: 1.3 });
          // Fells: across the lake and behind the fields
          if (local % 22 === 5) {
            const side: -1 | 1 = local % 44 === 5 ? -1 : 1;
            this.addSprite(i, { kind: 'fell', offset: side * (8 + rand(i * 7.7) * 4), scale: 2.2 + rand(i * 8.3) * 0.8 });
          }
        }
        break;
      }

      case 'kirkstonePass': {
        // Kirkstone Pass: the road climbs between crags and scree with dry-stone walls on
        // both kerbs, waterfalls coming down the gullies, the inn at the top, and the high
        // fells close on both sides
        for (let i = start; i < end; i++) {
          const local = i - start;
          this.addSprite(i, { kind: 'drystoneWall', offset: -1.45, scale: 1.15 });
          this.addSprite(i, { kind: 'drystoneWall', offset: 1.45, scale: 1.15 });
          // Crags close to the road on both sides
          if (local % 6 === 0) {
            const side: -1 | 1 = local % 12 === 0 ? -1 : 1;
            this.addSprite(i, { kind: 'crag', offset: side * (2.2 + rand(i * 2.7) * 1.2), scale: 1.2 + rand(i * 3.3) * 0.6 });
          }
          if (local % 8 === 5) {
            const side: -1 | 1 = rand(i * 3.9) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'crag', offset: side * (3.8 + rand(i * 4.1) * 1.5), scale: 1.6 + rand(i * 4.7) * 0.5 });
          }
          // Bracken and sheep on the rough ground, the odd wind-bent pine
          if (local % 3 === 1) {
            const side: -1 | 1 = rand(i * 5.3) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'bracken', offset: side * (1.62 + rand(i * 5.9) * 0.6), scale: 1 });
          }
          if (local % 13 === 7) {
            const side: -1 | 1 = rand(i * 6.1) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'herdwick', offset: side * (1.9 + rand(i * 6.7) * 1.2), scale: 1 });
          }
          if (local % 17 === 9) this.addSprite(i, { kind: 'pine', offset: -(2.6 + rand(i * 7.3) * 1.2), scale: 1.1 });
          // Waterfalls down the gullies
          if (local % 34 === 15) {
            const side: -1 | 1 = local % 68 === 15 ? 1 : -1;
            this.addSprite(i, { kind: 'waterfall', offset: side * (3.2 + rand(i * 7.9) * 1), scale: 1.5 });
          }
          // The inn near the top of the pass
          if (local % 140 === 70) this.addSprite(i, { kind: 'kirkstoneInn', offset: 2.6, scale: 1.2 });
          // High fells close on both sides
          if (local % 16 === 3) {
            const side: -1 | 1 = local % 32 === 3 ? -1 : 1;
            this.addSprite(i, { kind: 'fell', offset: side * (6 + rand(i * 8.9) * 3), scale: 2.4 + rand(i * 9.7) * 0.9 });
          }
        }
        break;
      }

      case 'egyptValley': {
        // Valley of Kings: an avenue of painted papyrus columns along the kerb, Anubis
        // shrines, colossi and obelisks a little back, the sphinx and temple gateways
        // further out, and pyramids with gilded capstones on the skyline. Date palms and
        // papyrus reeds where there's water, dry scrub on the sand.
        const MID: RoadsideSpriteKind[] = ['anubisShrine', 'pharaohColossus', 'obelisk', 'anubisShrine'];
        for (let i = start; i < end; i++) {
          const local = i - start;
          // Column avenue, staggered, spaced so the monuments behind show through
          if (local % 8 === 0) this.addSprite(i, { kind: 'lotusColumn', offset: -1.6, scale: 1.3 });
          if (local % 8 === 4) this.addSprite(i, { kind: 'lotusColumn', offset: 1.6, scale: 1.3 });
          // Reeds and scrub at the verge
          if (local % 5 === 3) {
            const side: -1 | 1 = rand(i * 7.3) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 7.9) < 0.6 ? 'papyrus' : 'dryShrub',
              offset: side * (1.42 + rand(i * 8.1) * 0.6),
              scale: 1.1,
            });
          }
          // Shrines, colossi and obelisks a little back, alternating sides
          if (local % 7 === 1) {
            const side: -1 | 1 = local % 14 === 1 ? -1 : 1;
            this.addSprite(i, {
              kind: MID[Math.floor(rand(i * 4.3) * MID.length)],
              offset: side * (2.5 + rand(i * 4.7) * 1.1),
              scale: 1.4 + rand(i * 5.1) * 0.3,
            });
          }
          // Date palms in loose groves
          if (local % 9 === 4) {
            const side: -1 | 1 = rand(i * 9.7) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'royalPalm', offset: side * (3.4 + rand(i * 10.3) * 1.6), scale: 1.2 + rand(i * 10.9) * 0.3 });
          }
          // The sphinx and temple gateways further out, on opposite sides
          if (local % 30 === 12) {
            const side: -1 | 1 = local % 60 === 12 ? 1 : -1;
            this.addSprite(i, { kind: 'sphinx', offset: side * (4.6 + rand(i * 6.7) * 1.2), scale: 1.6 });
          }
          if (local % 30 === 27) {
            const side: -1 | 1 = local % 60 === 27 ? -1 : 1;
            this.addSprite(i, { kind: 'templePylon', offset: side * (5 + rand(i * 6.1) * 1.5), scale: 1.7 });
          }
          // Pyramids on the skyline
          if (local % 24 === 9) {
            const side: -1 | 1 = rand(i * 11.7) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'egyptPyramid', offset: side * (8 + rand(i * 12.3) * 4), scale: 2.2 + rand(i * 12.9) * 0.8 });
          }
        }
        break;
      }

      case 'neonCity': {
        // A canyon of glowing towers, neon street lights on both kerbs, vertical signs
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 6 === 0) {
            this.addSprite(i, {
              kind: local % 12 === 0 ? 'neonTowerPink' : 'neonTowerCyan',
              offset: -(2.3 + rand(i * 2.9) * 0.5),
              scale: 1.9 + rand(i * 3.7) * 0.5,
            });
          }
          if (local % 6 === 3) {
            this.addSprite(i, {
              kind: local % 12 === 3 ? 'neonTowerCyan' : 'neonTowerPink',
              offset: 2.3 + rand(i * 4.1) * 0.5,
              scale: 1.9 + rand(i * 4.9) * 0.5,
            });
          }
          if (local % 4 === 1) {
            this.addSprite(i, { kind: 'streetLight', offset: -1.35, scale: 1.2 });
            this.addSprite(i, { kind: 'streetLight', offset: 1.35, scale: 1.2 });
          }
          if (local % 9 === 5) {
            const side: -1 | 1 = local % 18 === 5 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 6.7) < 0.5 ? 'neonSignArcade' : 'neonSignDisco',
              offset: side * 1.85,
              scale: 1.15,
            });
          }
        }
        // A row of boardings to announce the city
        this.addBillboardRow(start + 4, 3, 4, -1, 1.56, 1.25);
        break;
      }

      case 'ancientRuins': {
        // No trees: avenues of columns by the road, with statues, temples, walls, braziers and
        // monuments set further back on both sides
        const RUIN_LOW: RoadsideSpriteKind[] = ['rubble', 'ruinFallenColumn', 'ruinBrazier'];
        const RUIN_MID: RoadsideSpriteKind[] = ['ruinStatue', 'ruinWall', 'ruinMonolith', 'ruinArch'];
        const RUIN_BIG: RoadsideSpriteKind[] = ['ruinTemple', 'ruinPyramid', 'obelisk', 'ruinStatue'];
        const pickFrom = (list: RoadsideSpriteKind[], seed: number): RoadsideSpriteKind =>
          list[Math.floor(rand(seed) * list.length)];
        for (let i = start; i < end; i++) {
          const local = i - start;
          // Avenue of columns along the kerb
          if (local % 4 === 0) {
            const broken = rand(i * 2.1) < 0.4;
            this.addSprite(i, { kind: broken ? 'ruinColumnBroken' : 'ruinColumn', offset: -1.6, scale: 1.35 });
          }
          if (local % 4 === 2) {
            const broken = rand(i * 3.3) < 0.4;
            this.addSprite(i, { kind: broken ? 'ruinColumnBroken' : 'ruinColumn', offset: 1.6, scale: 1.35 });
          }
          // Braziers, fallen columns and rubble close to the road
          if (local % 5 === 3) {
            const side: -1 | 1 = rand(i * 7.1) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: pickFrom(RUIN_LOW, i * 8.3), offset: side * (1.45 + rand(i * 8.7) * 0.9), scale: 1.1 });
          }
          // Statues, walls, standing stones and arches a little back
          if (local % 6 === 1) {
            const side: -1 | 1 = local % 12 === 1 ? -1 : 1;
            this.addSprite(i, { kind: pickFrom(RUIN_MID, i * 4.9), offset: side * (2.5 + rand(i * 4.1) * 1.2), scale: 1.5 + rand(i * 5.3) * 0.4 });
          }
          // Big monuments well back, alternating sides
          if (local % 14 === 7) {
            const side: -1 | 1 = local % 28 === 7 ? 1 : -1;
            this.addSprite(i, { kind: pickFrom(RUIN_BIG, i * 6.7), offset: side * (3.8 + rand(i * 6.3) * 1.8), scale: 1.7 + rand(i * 9.1) * 0.5 });
          }
          // A second, deeper row of columns and monuments on the opposite side
          if (local % 9 === 5) {
            const side: -1 | 1 = rand(i * 10.1) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 11.3) < 0.5 ? 'ruinColumn' : pickFrom(RUIN_MID, i * 12.7),
              offset: side * (5 + rand(i * 13.1) * 2),
              scale: 1.6 + rand(i * 14.9) * 0.4,
            });
          }
        }
        break;
      }

      case 'deepForest': {
        // Deep, dark, misty pine forest: layered walls of tall trees on both sides
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 2 === 0) {
            const wood = (r: number): RoadsideSpriteKind => (r < 0.62 ? 'pine' : r < 0.9 ? 'cypress' : 'birch');
            this.addSprite(i, { kind: wood(rand(i * 2.1)), offset: -1.6, scale: 1.2 });
            this.addSprite(i, { kind: wood(rand(i * 3.7)), offset: 1.6, scale: 1.2 });
          }
          for (let layer = 0; layer < 3; layer++) {
            if ((local + layer) % 2 === 0) {
              const side: -1 | 1 = (local + layer) % 4 === 0 ? -1 : 1;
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
        // Open sand with the sea on the right: umbrellas, lifeguard towers, surfboards and
        // boats on the water. Palms and beach clubs are set back on the inland side.
        for (let i = start; i < end; i++) {
          const local = i - start;
          // Inland: a loose, varied line of palms well back from the road
          if (local % 6 === 0) {
            const r = rand(i * 2.9);
            const kind: RoadsideSpriteKind =
              r < 0.35 ? 'royalPalm' : r < 0.6 ? 'fanPalm' : this.pickPalm(-1, i * 3.3).kind;
            this.addSprite(i, { kind, offset: -(2.6 + rand(i * 4.1) * 1.0), scale: 1.2 + rand(i * 4.9) * 0.3 });
          }
          if (local % 30 === 12) {
            this.addSprite(i, {
              kind: rand(i * 8.3) < 0.5 ? 'miamiClub' : 'miamiHotel',
              offset: -(3.6 + rand(i * 9.3) * 0.5),
              scale: 1.7,
            });
          }
          if (local % 40 === 25) this.addSprite(i, { kind: 'volleyballNet', offset: -2.1, scale: 1.3 });
          // Sea side: sand dotted with beach life
          if (local % 4 === 1) {
            this.addSprite(i, {
              kind: 'beachUmbrella',
              offset: 1.7 + rand(i * 6.7) * 1.3,
              scale: 1.1 + rand(i * 7.9) * 0.4,
            });
          }
          if (local % 30 === 15) this.addSprite(i, { kind: 'lifeguardTower', offset: 2.6, scale: 1.5 });
          if (local % 22 === 7) this.addSprite(i, { kind: 'surfboards', offset: 2.2, scale: 1.2 });
          if (local % 17 === 9) this.addSprite(i, { kind: 'fanPalm', offset: 1.8 + rand(i * 5.5) * 0.5, scale: 1.1 });
          // Out on the water
          if (local % 26 === 4) {
            this.addSprite(i, { kind: 'sailboat', offset: 5 + rand(i * 10.7) * 5, scale: 1.6 + rand(i * 11.3) * 0.8 });
          }
          if (local % 47 === 30) this.addSprite(i, { kind: 'seaRock', offset: 4.2 + rand(i * 12.1) * 2, scale: 1.5 });
        }
        break;
      }

      case 'boardwalk': {
        // A row of pastel beach huts and tiki bars inland, sunbathers and boats seaward
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 5 === 0) {
            this.addSprite(i, {
              kind: local % 10 === 0 ? 'beachHutPink' : 'beachHutMint',
              offset: -(1.9 + rand(i * 2.3) * 0.2),
              scale: 1.25,
            });
          }
          if (local % 24 === 13) this.addSprite(i, { kind: 'tikiBar', offset: -2.5, scale: 1.3 });
          if (local % 10 === 7) this.addSprite(i, { kind: 'royalPalm', offset: -(3.1 + rand(i * 3.9) * 0.6), scale: 1.3 });
          if (local % 5 === 2) {
            this.addSprite(i, { kind: 'beachUmbrella', offset: 1.8 + rand(i * 4.7) * 1.2, scale: 1.15 });
          }
          if (local % 32 === 20) this.addSprite(i, { kind: 'volleyballNet', offset: 2.3, scale: 1.3 });
          if (local % 21 === 3) {
            this.addSprite(i, { kind: 'sailboat', offset: 5 + rand(i * 6.1) * 4, scale: 1.8 + rand(i * 6.9) * 0.6 });
          }
        }
        break;
      }

      case 'coastHighway': {
        // Clifftop road: stone pines and cypresses inland, rocks and boats in the sea just
        // below, and the odd lighthouse on the headland
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 6 === 0) {
            this.addSprite(i, {
              kind: rand(i * 2.1) < 0.6 ? 'umbrellaPine' : 'cypress',
              offset: -(1.8 + rand(i * 2.9) * 1.2),
              scale: 1.3 + rand(i * 3.7) * 0.4,
            });
          }
          if (local % 11 === 5) {
            this.addSprite(i, { kind: 'umbrellaPine', offset: -(3.4 + rand(i * 4.3) * 1.6), scale: 1.6 });
          }
          if (local % 4 === 2) this.addSprite(i, { kind: 'bush', offset: -(1.45 + rand(i * 5.1) * 0.3), scale: 1 });
          if (local % 90 === 45) this.addSprite(i, { kind: 'lighthouse', offset: 2.5, scale: 1.7 });
          if (local % 13 === 6) this.addSprite(i, { kind: 'seaRock', offset: 3.3 + rand(i * 6.7) * 2.5, scale: 1.4 });
          if (local % 29 === 17) {
            this.addSprite(i, { kind: 'sailboat', offset: 5 + rand(i * 7.3) * 5, scale: 1.7 + rand(i * 7.9) * 0.6 });
          }
        }
        break;
      }

      case 'surfBeach': {
        // Surf culture: board racks and surf shacks on bright sand, fan palms, big surf
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 5 === 0) {
            this.addSprite(i, { kind: 'fanPalm', offset: -(1.8 + rand(i * 2.7) * 0.9), scale: 1.2 + rand(i * 3.1) * 0.3 });
          }
          if (local % 12 === 6) {
            this.addSprite(i, {
              kind: rand(i * 3.9) < 0.5 ? 'beachHutPink' : 'beachHutMint',
              offset: -(2.5 + rand(i * 4.3) * 0.4),
              scale: 1.25,
            });
          }
          if (local % 30 === 18) this.addSprite(i, { kind: 'tikiBar', offset: -2.8, scale: 1.3 });
          if (local % 9 === 3) this.addSprite(i, { kind: 'royalPalm', offset: -(3.6 + rand(i * 5.3) * 1.2), scale: 1.3 });
          if (local % 6 === 2) this.addSprite(i, { kind: 'surfboards', offset: 1.9 + rand(i * 5.9) * 1.0, scale: 1.2 });
          if (local % 7 === 5) this.addSprite(i, { kind: 'beachUmbrella', offset: 2.0 + rand(i * 6.3) * 1.0, scale: 1.1 });
          if (local % 25 === 12) this.addSprite(i, { kind: 'lifeguardTower', offset: 2.7, scale: 1.5 });
          if (local % 19 === 8) this.addSprite(i, { kind: 'seaRock', offset: 3.8 + rand(i * 7.1) * 2, scale: 1.3 });
          if (local % 23 === 2) {
            this.addSprite(i, { kind: 'sailboat', offset: 5.5 + rand(i * 8.7) * 4, scale: 1.6 + rand(i * 9.1) * 0.6 });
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
        case 'approach': {
          const startIdx = this.segments.length;
          this.addApproach(step.zone, step.shapes, step);
          if (step.sea) {
            const { side, from, to, farEdge } = step.sea;
            this.bringInSea(side, startIdx + from, startIdx + to, farEdge);
          }
          break;
        }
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

    // Populate each distinct zone along the highway
    for (const span of this.spans) {
      this.populateZone(span);
    }

    this.addDeepScenery();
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
    };
  }

  /**
   * Arcade-style tree rows: trees hugging the road are snapped onto a fixed
   * lane per side, evenly spaced and staggered left/right, at one consistent
   * size, so they read as a rhythmic row rushing past (OutRun-style) rather
   * than random scatter. Far background trees are left as placed.
   */
  /**
   * Straight after a fork, a route starts quiet: for the first stretch the side facing the
   * other road is kept clear (both roads are on screen side by side, so anything there
   * would sit on or over the other road), and on the outer side only low props appear at
   * first, with taller scenery fading in as you get into the new area.
   */
  private thinEntry(): void {
    if (!this.entrySide) return;
    const inner = -this.entrySide; // the side the other road is on
    const count = Math.min(this.segments.length, ENTRY_RAMP);
    for (let j = 0; j < count; j++) {
      const seg = this.segments[j];
      const t = j / ENTRY_RAMP;
      const tallChance = smoothstep((t - 0.4) / 0.6);
      seg.sprites = seg.sprites.filter((sp, k) => {
        if (Math.sign(sp.offset) === inner && j < ENTRY_INNER_CLEAR) return false;
        if (LOW_PROPS.has(sp.kind)) return true;
        return rand(j * 7.7 + k * 3.1) < tallChance;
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
  }

  /**
   * Adds a second layer of scenery set well back from the road. Each zone reuses the props it
   * already has (so the theme holds together) and the kerbside rows stay as they were.
   * Forks are skipped: the other branch of the road runs through that space.
   */
  private addDeepScenery(): void {
    const NOT_DEEP = new Set<RoadsideSpriteKind>([
      'forkGantry', 'forkGantryForest', 'forkGantryBeach', 'forkGantryShore', 'forkGantryRuins', 'forkGantryWoods', 'forkGantryNeon', 'startBanner', 'finishBanner',
      'chevronLeft', 'chevronRight', 'billboardTurbo', 'billboardSynth', 'billboardBeach', 'column',
      'neonSignArcade', 'neonSignDisco', 'streetLight', 'lighthouse', 'sailboat', 'lifeguardTower',
      // Walls and fences run beside the road; scattered further back they'd make no sense
      'drystoneWall', 'woodenFence', 'kirkstoneInn',
    ]);
    const FORK_ZONES = new Set(['THE FORK', 'FOREST FORK', 'COAST FORK', 'SHORE FORK', 'RUINS FORK', 'WOODS FORK', 'NEON FORK']);
    const DEEP_EVERY = 2; // one back-layer prop per this many segments, alternating sides
    const NEAREST = 3.2;
    const SPREAD = 3.6; // deep props sit from NEAREST to NEAREST + SPREAD road half-widths out
    // Mid-depth low foliage between the kerb and the deep layer
    const MID_EVERY = 4;

    for (const span of this.spans) {
      if (FORK_ZONES.has(span.zone.name)) continue;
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
        if ((i - span.start) % DEEP_EVERY === 0) {
          const side: -1 | 1 = rand(i * 1.37) < 0.5 ? -1 : 1;
          let kind = pool[Math.floor(rand(i * 5.31) * pool.length)];
          // Leaning palms come in left and right versions: use the one for this side
          if (kind.startsWith('palmLeft') || kind.startsWith('palmRight')) {
            kind = kind.replace(/^palm(Left|Right)/, side < 0 ? 'palmLeft' : 'palmRight') as RoadsideSpriteKind;
          }
          this.addSprite(i, {
            kind,
            offset: side * (NEAREST + rand(i * 7.13) * SPREAD),
            scale: 1.25 + rand(i * 3.77) * 0.7,
          });
        }
        if (low.length > 0 && (i - span.start) % MID_EVERY === 1) {
          for (const side of [-1, 1] as const) {
            if (rand(i * 2.9 + side) < 0.6) {
              this.addSprite(i, {
                kind: low[Math.floor(rand(i * 4.1 + side) * low.length)],
                offset: side * (2.1 + rand(i * 6.2 + side) * 1.6),
                scale: 1 + rand(i * 8.4 + side) * 0.4,
              });
            }
          }
        }
      }
    }
  }

  private regularizeRoadsideTrees(): void {
    const NEAR_LIMIT = 2.3;
    const SPACING = 6; // segments between trees on one side
    const NEAR_LANE = 1.5;
    const NEAR_SCALE = 1.2;
    const treeKinds = new Set<RoadsideSpriteKind>([
      'palmLeftUpright',
      'palmRightUpright',
      'palmLeftArch',
      'palmRightArch',
      'palmLeftOverhang',
      'palmRightOverhang',
      'pine',
      'cypress',
      'jacaranda',
      'banyan',
      'royalPalm',
      'fanPalm',
      'birch',
      'autumnMaple',
      'umbrellaPine',
    ]);
    // Beaches and forks keep their own looser layout
    const loose = (seg: RoadSegment | undefined): boolean => !seg || LOOSE_LAYOUT_ZONES.has(seg.zoneName);
    const canopyReach = (kind: RoadsideSpriteKind): number =>
      kind.endsWith('Overhang') ? 0.28 : kind.endsWith('Arch') ? 0.14 : 0;

    const moved: Array<{ index: number; sprite: RoadsideSprite }> = [];
    for (const seg of this.segments) {
      seg.sprites = seg.sprites.filter((sprite) => {
        const isNearTree = !loose(seg) && treeKinds.has(sprite.kind) && Math.abs(sprite.offset) <= NEAR_LIMIT;
        if (isNearTree) moved.push({ index: seg.index, sprite });
        return !isNearTree;
      });
    }

    const taken = new Set<string>();
    for (const { index, sprite } of moved) {
      const side = sprite.offset < 0 ? -1 : 1;
      const phase = side < 0 ? 0 : SPACING / 2;
      const slot = Math.round((index - phase) / SPACING) * SPACING + phase;
      const key = `${side}:${slot}`;
      if (taken.has(key) || slot < 0 || slot >= this.segments.length || loose(this.segments[slot])) continue;
      taken.add(key);
      this.addSprite(slot, {
        kind: sprite.kind,
        offset: side * (NEAR_LANE + canopyReach(sprite.kind)),
        scale: NEAR_SCALE,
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
export function buildTrack(course: CourseLayout = { routes: COURSE }): Track {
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
    }
  }

  const routes = {} as Record<RouteId, Route>;
  for (const id of ALL_ROUTES) routes[id] = builders[id].build();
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
 * Fixes a song course's finish line for the race: moves it to `index` and clears the music
 * pickups beyond it (the road was built, pickups and all, out to the furthest the finish
 * could be).
 */
export function setParFinish(route: Route, index: number): void {
  moveFinishLine(route, index);
  const finish = route.finishIndex ?? route.segments.length;
  for (let i = finish; i < route.segments.length; i++) route.segments[i].pickups = [];
}
