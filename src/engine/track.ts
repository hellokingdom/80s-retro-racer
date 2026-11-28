import type {
  Route,
  RouteId,
  RoadSegment,
  RoadsideSprite,
  RoadsideSpriteKind,
  SegmentPoint,
  Track,
} from '../types';
import { FORK_SEPARATION, ROAD_HALF_WIDTH, RUMBLE_LENGTH, SEA_EDGE, SEGMENT_LENGTH } from './constants';
import { easeIn, easeInOut, easeOut } from './projection';
import { ALL_ROUTES, FINISH_ROUTES, ROUTE_TREE } from './route';
import { COURSE, START_LINE_SEGMENT } from './course';
import type { CourseStep, ForkKind } from './course';

export type ZoneId =
  | 'oceanDrive'
  | 'palmCanopy'
  | 'neonCorridor'
  | 'blossomHills'
  | 'cypressCanyon'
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
  | 'beachFork';

interface ZoneStyle {
  id: ZoneId;
  name: string;
  grassLight: string;
  grassDark: string;
  /** Open sea on this side of the road */
  waterSide?: -1 | 1;
  /** Misty zone */
  foggy?: boolean;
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
    grassLight: '#cfa868',
    grassDark: '#c0985a',
  },
  desert: {
    id: 'desert',
    name: 'DESERT HIGHWAY',
    grassLight: '#d79a55',
    grassDark: '#c88a47',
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

/** Fork geometry (segments) */
const FORK_LENGTH = 450;
/** The single road stays whole for this long, then splits smoothly over FORK_SPLIT_LENGTH */
const FORK_WHOLE_LENGTH = 60;
const FORK_SPLIT_LENGTH = 340;
/** Each branch starts centred on its own road, then eases to the centre line */
const BRANCH_PEEL_LENGTH = 120;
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
    const zone: ZoneId = kind === 'forest' ? 'forestFork' : kind === 'beach' ? 'beachFork' : 'fork';
    this.addSection(zone, 0, FORK_LENGTH, 0, 0, 0);
    for (let j = 0; j < FORK_LENGTH; j++) {
      this.segments[startIdx + j].fork = smoothstep((j - FORK_WHOLE_LENGTH) / FORK_SPLIT_LENGTH);
    }
    return this;
  }

  /** Branch starts centred on its own fork road (`side` -1 left / +1 right), then eases in. */
  peelFrom(side: -1 | 1): this {
    for (let j = 0; j < Math.min(BRANCH_PEEL_LENGTH, this.segments.length); j++) {
      this.segments[j].lateral = side * FORK_SEPARATION * (1 - smoothstep(j / BRANCH_PEEL_LENGTH));
    }
    return this;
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
      waterEdge: SEA_EDGE,
      foggy: zone.foggy ?? false,
      checker: false,
      sprites: [],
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
        offset: side * offset,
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

  /**
   * One prop for a side of a fork (offset is how far beyond the road edge it stands).
   * First fork: forest pines left, palms right. Forest fork: ruins left, deep pines right.
   * Coast fork: neon towers left, cacti and mesas right.
   */
  private forkSideProp(zone: ZoneId, side: -1 | 1, i: number): RoadsideSprite {
    const r = (n: number): number => rand(i * n + (side > 0 ? 17 : 0));
    if (zone === 'forestFork') {
      if (side < 0) {
        return r(2.1) < 0.6
          ? { kind: r(3.7) < 0.5 ? 'ruinColumnBroken' : 'ruinColumn', offset: r(4.3) * 1.4, scale: 1.4 }
          : { kind: 'obelisk', offset: 1 + r(5.1) * 2, scale: 1.6 };
      }
      return { kind: r(6.3) < 0.75 ? 'pine' : 'cypress', offset: r(7.1) * 2.4, scale: 1.6 + r(8.9) * 0.6 };
    }
    if (zone === 'beachFork') {
      if (side < 0) {
        return r(2.9) < 0.5
          ? { kind: r(3.3) < 0.5 ? 'neonTowerPink' : 'neonTowerCyan', offset: 0.6 + r(4.7) * 1.2, scale: 1.9 }
          : { kind: 'streetLight', offset: r(5.3) * 0.6, scale: 1.2 };
      }
      return r(6.1) < 0.8
        ? { kind: 'cactus', offset: r(7.3) * 2, scale: 1.3 + r(8.1) * 0.5 }
        : { kind: 'mesa', offset: 1.5 + r(9.7) * 2.5, scale: 2.2 };
    }
    if (side < 0) {
      return { kind: r(2.3) < 0.7 ? 'pine' : 'cypress', offset: r(3.1) * 2.4, scale: 1.5 + r(4.7) * 0.6 };
    }
    const p = this.pickPalm(1, i * 5.3);
    return { kind: p.kind, offset: r(6.1) * 2.2 + p.extraOffset, scale: 1.3 + r(7.7) * 0.5 };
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
          // Formal boulevard rhythm: alternating manicured palms & slender cypresses
          if ((i - start) % 4 === 0) {
            const useCypress = (i - start) % 8 === 4;
            if (useCypress) {
              this.addSprite(i, { kind: 'cypress', offset: -1.55, scale: 1.3 + rand(i * 5.1) * 0.25 });
              this.addSprite(i, { kind: 'cypress', offset: 1.55, scale: 1.3 + rand(i * 6.3) * 0.25 });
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
        // Pure soaring tropical palm grove — overhanging canopy tunnel, zero buildings!
        for (let i = start; i < end; i++) {
          if ((i - start) % 2 === 0) {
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
          if ((i - start) % 3 === 1) {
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
        // Lush flowering inland botanical ridge — dominated by magenta jacarandas & shady banyans
        for (let i = start; i < end; i++) {
          if ((i - start) % 3 === 0) {
            const leftKind: RoadsideSpriteKind = rand(i * 2.9) < 0.62 ? 'jacaranda' : 'banyan';
            const rightKind: RoadsideSpriteKind = rand(i * 3.7 + 5) < 0.58 ? 'jacaranda' : 'banyan';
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
            const kind: RoadsideSpriteKind = rand(i * 8.3) < 0.5 ? 'banyan' : 'jacaranda';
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

      case 'cypressCanyon': {
        // Fast downhill evergreen ridge — dense pines & slender Italian cypresses
        for (let i = start; i < end; i++) {
          if ((i - start) % 2 === 0) {
            const leftKind: RoadsideSpriteKind = rand(i * 3.3) < 0.58 ? 'pine' : 'cypress';
            const rightKind: RoadsideSpriteKind = rand(i * 4.1 + 7) < 0.58 ? 'pine' : 'cypress';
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
          if ((i - start) % 5 === 2) {
            this.addSprite(i, { kind: 'cypress', offset: -1.52, scale: 1.35 + rand(i * 4.9) * 0.3 });
            this.addSprite(i, { kind: 'cypress', offset: 1.52, scale: 1.35 + rand(i * 5.7) * 0.3 });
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
      case 'beachFork': {
        // Long approach with big overhead signs. Each side shows a taste of where its road
        // goes, so you can see the choice coming before you read the signs.
        const gantry: RoadsideSpriteKind =
          zone.id === 'forestFork' ? 'forkGantryForest' : zone.id === 'beachFork' ? 'forkGantryBeach' : 'forkGantry';
        for (let i = start; i < end; i++) {
          const local = i - start;
          const split = FORK_SEPARATION * this.segments[i].fork;
          if (local === 40 || local === 220 || local === 380) {
            this.addSprite(i, { kind: gantry, offset: 0, scale: 1 });
          }
          if (local % 2 === 0) {
            const left = this.forkSideProp(zone.id, -1, i);
            const right = this.forkSideProp(zone.id, 1, i);
            this.addSprite(i, { ...left, offset: -(2.5 + split + left.offset) });
            this.addSprite(i, { ...right, offset: 2.5 + split + right.offset });
          }
          // Scrub on the island between the two roads
          if (split > 1.2 && local % 4 === 0) {
            this.addSprite(i, { kind: zone.id === 'beachFork' ? 'dryShrub' : 'bush', offset: 0, scale: 1.1 });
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
              kind: 'cactus',
              offset: side * (1.6 + rand(i * 2.3) * 0.9),
              scale: 1.3 + rand(i * 3.1) * 0.5,
            });
          }
          if (local % 22 === 7) {
            const side: -1 | 1 = rand(i * 4.7) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: 'mesa',
              offset: side * (3.8 + rand(i * 5.3) * 2.6),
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
        // Rows of standing and broken columns, crumbling arches, obelisks and rubble
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 5 === 0) {
            const broken = rand(i * 2.1) < 0.45;
            this.addSprite(i, { kind: broken ? 'ruinColumnBroken' : 'ruinColumn', offset: -1.6, scale: 1.35 });
          }
          if (local % 5 === 2) {
            const broken = rand(i * 3.3) < 0.45;
            this.addSprite(i, { kind: broken ? 'ruinColumnBroken' : 'ruinColumn', offset: 1.6, scale: 1.35 });
          }
          if (local % 28 === 14) {
            const side: -1 | 1 = local % 56 === 14 ? -1 : 1;
            this.addSprite(i, { kind: 'ruinArch', offset: side * (2.7 + rand(i * 4.1) * 0.6), scale: 1.8 });
          }
          if (local % 17 === 9) {
            const side: -1 | 1 = rand(i * 5.9) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'obelisk', offset: side * (3.3 + rand(i * 6.3) * 1.6), scale: 1.7 });
          }
          if (local % 4 === 3) {
            const side: -1 | 1 = rand(i * 7.1) < 0.5 ? -1 : 1;
            this.addSprite(i, { kind: 'rubble', offset: side * (1.45 + rand(i * 8.7) * 0.9), scale: 1.1 });
          }
          // The forest is creeping back in
          if (local % 7 === 4) {
            const side: -1 | 1 = rand(i * 9.7) < 0.5 ? -1 : 1;
            this.addSprite(i, {
              kind: rand(i * 10.3) < 0.6 ? 'banyan' : 'cypress',
              offset: side * (2.6 + rand(i * 11.1) * 1.8),
              scale: 1.4 + rand(i * 12.7) * 0.5,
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
            this.addSprite(i, { kind: rand(i * 2.1) < 0.7 ? 'pine' : 'cypress', offset: -1.6, scale: 1.2 });
            this.addSprite(i, { kind: rand(i * 3.7) < 0.7 ? 'pine' : 'cypress', offset: 1.6, scale: 1.2 });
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
        // Sunny strip of sand with the sea on the right: umbrellas, lifeguard towers, shoreline palms, beach clubs
        for (let i = start; i < end; i++) {
          const local = i - start;
          if (local % 2 === 0) {
            const pL = this.pickPalm(-1, i * 2.9);
            const pR = this.pickPalm(1, i * 3.3);
            this.addSprite(i, { kind: pL.kind, offset: -(1.5 + pL.extraOffset), scale: 1.2 });
            this.addSprite(i, { kind: pR.kind, offset: 1.5 + pR.extraOffset, scale: 1.2 });
          }
          if (local % 5 === 1) {
            this.addSprite(i, {
              kind: 'beachUmbrella',
              offset: -(1.9 + rand(i * 4.1) * 0.9),
              scale: 1.1 + rand(i * 5.3) * 0.4,
            });
            this.addSprite(i + 2, {
              kind: 'beachUmbrella',
              offset: 1.9 + rand(i * 6.7) * 0.9,
              scale: 1.1 + rand(i * 7.9) * 0.4,
            });
          }
          if (local % 18 === 9) {
            this.addSprite(i, {
              kind: 'lifeguardTower',
              offset: local % 36 === 9 ? -2.5 : 2.5,
              scale: 1.5,
            });
          }
          if (local % 28 === 6) {
            this.addSprite(i, { kind: 'miamiClub', offset: -(3.2 + rand(i * 8.3) * 0.4), scale: 1.7 });
          } else if (local % 28 === 20) {
            this.addSprite(i, { kind: 'miamiHotel', offset: -(3.4 + rand(i * 9.3) * 0.4), scale: 1.75 });
          }
          if (local % 7 === 3) {
            const p = this.pickPalm(-1, i * 10.7);
            this.addSprite(i, { kind: p.kind, offset: -(4.2 + rand(i * 11.9) * 1.6), scale: 1.4 });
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

    this.regularizeRoadsideTrees();

    // Keep the start/finish area clear so the banner and line read cleanly
    for (const { index, banner } of this.lineSprites) {
      for (let i = Math.max(0, index - 3); i <= index + 3 && i < this.segments.length; i++) {
        this.segments[i].sprites = this.segments[i].sprites.filter((sp) => Math.abs(sp.offset) > 2.2);
      }
      this.addSprite(index, { kind: banner, offset: 0, scale: 1 });
    }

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
    ]);
    const canopyReach = (kind: RoadsideSpriteKind): number =>
      kind.endsWith('Overhang') ? 0.28 : kind.endsWith('Arch') ? 0.14 : 0;

    const moved: Array<{ index: number; sprite: RoadsideSprite }> = [];
    for (const seg of this.segments) {
      seg.sprites = seg.sprites.filter((sprite) => {
        const isNearTree = treeKinds.has(sprite.kind) && Math.abs(sprite.offset) <= NEAR_LIMIT;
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
      if (taken.has(key) || slot < 0 || slot >= this.segments.length) continue;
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
      builders[child] = new TrackBuilder(child, y).addSteps(course.routes[child]).peelFrom(side);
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
  return track;
}

/** The hand-made course from course.ts */
export function buildDemoTrack(): Track {
  return buildTrack({ routes: COURSE });
}

/**
 * Moves a branch's finish line (chequered line and banner) to another segment, within its
 * allowed range. Used to keep the finish in step with the song.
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
