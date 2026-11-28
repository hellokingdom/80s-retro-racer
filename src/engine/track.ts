import type {
  RoadSegment,
  RoadsideSprite,
  RoadsideSpriteKind,
  SegmentPoint,
  Track,
} from '../types';
import { RUMBLE_LENGTH, SEGMENT_LENGTH } from './constants';
import { easeIn, easeInOut, easeOut } from './projection';

type ZoneId =
  | 'oceanDrive'
  | 'palmCanopy'
  | 'neonCorridor'
  | 'blossomHills'
  | 'cypressCanyon'
  | 'midtownStrip'
  | 'sunsetPromenade';

interface ZoneStyle {
  id: ZoneId;
  name: string;
  grassLight: string;
  grassDark: string;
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

  private lastY(): number {
    return this.segments.length === 0
      ? 0
      : this.segments[this.segments.length - 1].p2.world.y;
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
    }
  }

  build(): Track {
    // Start/finish neon archway pillars
    for (const idx of [2, 6]) {
      this.addSprite(idx, { kind: 'column', offset: -1.36, scale: 1.2 });
      this.addSprite(idx, { kind: 'column', offset: 1.36, scale: 1.2 });
    }

    // Populate each distinct zone along the highway
    for (const span of this.spans) {
      this.populateZone(span);
    }

    this.regularizeRoadsideTrees();

    return {
      segments: this.segments,
      length: this.segments.length * SEGMENT_LENGTH,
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

/**
 * Builds a progression-driven 7-zone Miami coastal highway loop:
 * Ocean Drive -> Palm Canopy -> Neon Causeway -> Blossom Hills ->
 * Cypress Ridge -> Midtown Strip -> Sunset Promenade (returns smoothly to y = 0).
 */
export function buildDemoTrack(): Track {
  const builder = new TrackBuilder();

  // 1. Ocean Drive: sunlit Art Deco hotel boulevard with gentle rise
  builder.addSection('oceanDrive', 25, 45, 25, 0, 14);
  // 2. Palm Canopy: sweeping coastal right bend dipping over a crest into a towering palm tunnel
  builder.addSection('palmCanopy', 30, 55, 30, 3.2, -26);
  // 3. Neon Causeway: roller-coaster double undulation with deliberate advertising boarding rows
  builder.addSection('neonCorridor', 20, 26, 20, -2.0, 28);
  builder.addSection('neonCorridor', 20, 26, 20, 2.4, -30);
  // 4. Blossom Hills: wide high-speed left sweeper climbing a lush jacaranda & banyan hillside
  builder.addSection('blossomHills', 35, 65, 35, -4.0, 42);
  // 5. Cypress Ridge: fast downhill S-bend through dense pines & Italian cypresses
  builder.addSection('cypressCanyon', 25, 38, 25, 3.6, -24);
  builder.addSection('cypressCanyon', 25, 38, 25, -3.4, -20);
  // 6. Midtown Strip: sweeping neon waterfront high-rises & clubs
  builder.addSection('midtownStrip', 22, 42, 22, 2.2, 24);
  // 7. Sunset Promenade: airy oceanfront finish straight returning smoothly to y = 0
  builder.addSection('sunsetPromenade', 25, 45, 25, 0, -8);

  return builder.build();
}
