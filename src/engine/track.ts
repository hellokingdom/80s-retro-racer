import type { RoadSegment, RoadsideSprite, SegmentPoint, Track } from '../types';
import { RUMBLE_LENGTH, SEGMENT_LENGTH } from './constants';
import { easeIn, easeInOut, easeOut } from './projection';

function createSegmentPoint(z: number, y: number): SegmentPoint {
  return {
    world: { x: 0, y, z },
    camera: { x: 0, y: 0, z: 0 },
    screen: { x: 0, y: 0, w: 0, scale: 0 },
  };
}

class TrackBuilder {
  private readonly segments: RoadSegment[] = [];

  private lastY(): number {
    return this.segments.length === 0
      ? 0
      : this.segments[this.segments.length - 1].p2.world.y;
  }

  private addSegment(curve: number, endY: number): void {
    const index = this.segments.length;
    const startY = this.lastY();
    this.segments.push({
      index,
      p1: createSegmentPoint(index * SEGMENT_LENGTH, startY),
      p2: createSegmentPoint((index + 1) * SEGMENT_LENGTH, endY),
      curve,
      clip: 0,
      isLight: Math.floor(index / RUMBLE_LENGTH) % 2 === 0,
      sprites: [],
    });
  }

  /**
   * Adds a smooth section with enter/hold/leave blending for both horizontal
   * curve and vertical hill undulation.
   */
  addSection(enter: number, hold: number, leave: number, curve: number, hillDeltaY: number): this {
    const startY = this.lastY();
    const endY = startY + hillDeltaY * SEGMENT_LENGTH;
    const total = enter + hold + leave;

    for (let n = 0; n < enter; n++) {
      const c = easeIn(0, curve, n / enter);
      const y = easeInOut(startY, endY, n / total);
      this.addSegment(c, y);
    }
    for (let n = 0; n < hold; n++) {
      const y = easeInOut(startY, endY, (enter + n) / total);
      this.addSegment(curve, y);
    }
    for (let n = 0; n < leave; n++) {
      const c = easeOut(curve, 0, n / leave);
      const y = easeInOut(startY, endY, (enter + hold + n) / total);
      this.addSegment(c, y);
    }
    return this;
  }

  addSprite(segmentIndex: number, sprite: RoadsideSprite): void {
    const seg = this.segments[segmentIndex];
    if (seg) {
      seg.sprites.push(sprite);
    }
  }

  build(): Track {
    const billboards = ['billboardTurbo', 'billboardSynth', 'billboardBeach'] as const;
    const leftPalms = ['palmLeftUpright', 'palmLeftArch', 'palmLeftOverhang'] as const;
    const rightPalms = ['palmRightUpright', 'palmRightArch', 'palmRightOverhang'] as const;
    const otherTrees = ['pine', 'cypress', 'jacaranda', 'banyan'] as const;
    const miamiBuildings = ['miamiHotel', 'miamiClub', 'miamiTower'] as const;

    // Deterministic 0..1 pseudo-random helper for organic, non-repetitive tree heights & leans
    const rand = (seed: number): number => {
      const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    };

    const pickPalm = (side: -1 | 1, seed: number): { kind: (typeof leftPalms)[number] | (typeof rightPalms)[number]; extraOffset: number } => {
      const r = rand(seed);
      const list = side < 0 ? leftPalms : rightPalms;
      if (r < 0.34) {
        return { kind: list[0], extraOffset: 0 }; // Upright
      }
      if (r < 0.72) {
        return { kind: list[1], extraOffset: 0.14 }; // Graceful arch over shoulder
      }
      return { kind: list[2], extraOffset: 0.28 }; // Dramatic road-overhanging canopy!
    };

    const pickOtherTree = (seed: number): { kind: (typeof otherTrees)[number]; scale: number } => {
      const r = rand(seed);
      if (r < 0.28) return { kind: 'pine', scale: 1.35 + rand(seed + 1.1) * 0.65 };
      if (r < 0.54) return { kind: 'cypress', scale: 1.25 + rand(seed + 2.3) * 0.55 };
      if (r < 0.78) return { kind: 'jacaranda', scale: 1.25 + rand(seed + 3.7) * 0.55 };
      return { kind: 'banyan', scale: 1.25 + rand(seed + 4.9) * 0.5 };
    };

    // Start/finish neon archway columns + Miami beachfront welcome hotels
    for (const idx of [2, 6]) {
      this.addSprite(idx, { kind: 'column', offset: -1.36, scale: 1.15 });
      this.addSprite(idx, { kind: 'column', offset: 1.36, scale: 1.15 });
    }
    this.addSprite(12, { kind: 'miamiHotel', offset: -2.55, scale: 1.75 });
    this.addSprite(16, { kind: 'miamiClub', offset: 2.55, scale: 1.7 });

    // Lush Miami Ocean Drive scenery: palms, pines, cypresses, jacarandas, banyans & Art Deco facades
    for (let i = 8; i < this.segments.length; i++) {
      const seg = this.segments[i];

      // 1. Curve warning chevrons along the outside shoulder of sharp bends
      if (Math.abs(seg.curve) > 2.3 && i % 5 === 0) {
        if (seg.curve > 0) {
          this.addSprite(i, { kind: 'chevronRight', offset: -1.32, scale: 0.85 });
        } else {
          this.addSprite(i, { kind: 'chevronLeft', offset: 1.32, scale: 0.85 });
        }
      }

      // 2. Miami Art Deco hotel, club & condo tower facades lining the boulevard backdrop
      if (i % 16 === 4) {
        const bSide: -1 | 1 = Math.floor(i / 16) % 2 === 0 ? -1 : 1;
        const bKind = miamiBuildings[Math.floor(rand(i * 19.3) * miamiBuildings.length)];
        const bScale = bKind === 'miamiTower' ? 1.85 + rand(i * 21.1) * 0.45 : 1.6 + rand(i * 21.1) * 0.35;
        this.addSprite(i, {
          kind: bKind,
          offset: bSide * (2.55 + rand(i * 23.7) * 0.85),
          scale: bScale,
        });
        // Flank Art Deco facades with tall Italian cypress trees on the curb
        this.addSprite(i + 1, {
          kind: 'cypress',
          offset: bSide * (1.72 + rand(i * 25.1) * 0.2),
          scale: 1.35 + rand(i * 27.3) * 0.35,
        });
      }

      // Occasional full Ocean Drive resort strip (buildings on BOTH sides at once!)
      if (i % 48 === 28) {
        this.addSprite(i, { kind: 'miamiHotel', offset: -2.75, scale: 1.8 });
        this.addSprite(i, { kind: 'miamiTower', offset: 2.85, scale: 1.95 });
      }

      // 3. Frequent retro neon billboards along both sides
      if (i % 18 === 0) {
        const kind = billboards[Math.floor(i / 18) % billboards.length];
        const side = (Math.floor(i / 18) % 2 === 0 ? -1 : 1) * (1.62 + rand(i * 1.7) * 0.4);
        this.addSprite(i, { kind, offset: side, scale: 1.25 });
      } else if (i % 54 === 27) {
        const kind = billboards[(i + 1) % billboards.length];
        this.addSprite(i, { kind, offset: -1.72, scale: 1.2 });
        this.addSprite(i, { kind, offset: 1.72, scale: 1.2 });
      }

      // 4. Foreground mix: towering varied palms + abundant pines, cypresses, jacarandas & banyans
      if (i % 3 === 0) {
        // ~45% varied non-palm tropical/coastal trees, ~55% varied height/overhang palms
        const leftIsOther = rand(i * 3.7 + 1) < 0.45;
        const rightIsOther = rand(i * 4.3 + 5) < 0.45;

        if (leftIsOther) {
          const treeL = pickOtherTree(i * 5.9);
          this.addSprite(i, {
            kind: treeL.kind,
            offset: -(1.55 + rand(i * 3.1) * 0.65),
            scale: treeL.scale,
          });
        } else {
          const palmL = pickPalm(-1, i * 2.3);
          this.addSprite(i, {
            kind: palmL.kind,
            offset: -(1.42 + palmL.extraOffset + rand(i * 3.1) * 0.55),
            scale: 0.9 + rand(i * 5.3) * 1.05,
          });
        }

        if (rightIsOther) {
          const treeR = pickOtherTree(i * 6.7 + 13);
          this.addSprite(i, {
            kind: treeR.kind,
            offset: 1.55 + rand(i * 4.7) * 0.65,
            scale: treeR.scale,
          });
        } else {
          const palmR = pickPalm(1, i * 2.9 + 17);
          this.addSprite(i, {
            kind: palmR.kind,
            offset: 1.42 + palmR.extraOffset + rand(i * 4.7) * 0.55,
            scale: 0.9 + rand(i * 6.1 + 9) * 1.05,
          });
        }
      }

      // 5. Occasional dramatic overhanging palm-tunnel pairs framing the highway
      if (i % 29 === 10) {
        this.addSprite(i, {
          kind: 'palmLeftOverhang',
          offset: -(1.58 + rand(i * 7.1) * 0.18),
          scale: 1.35 + rand(i * 8.3) * 0.5,
        });
        this.addSprite(i, {
          kind: 'palmRightOverhang',
          offset: 1.58 + rand(i * 9.7) * 0.18,
          scale: 1.35 + rand(i * 10.9) * 0.5,
        });
      }

      // 6. Second deeper treeline layer further off the road (heavy mix of pines, banyans, jacarandas & palms)
      if (i % 4 === 1) {
        const deepSide: -1 | 1 = i % 8 === 1 ? -1 : 1;
        if (rand(i * 13.7) < 0.55) {
          const deepTree = pickOtherTree(i * 15.1 + 29);
          this.addSprite(i, {
            kind: deepTree.kind,
            offset: deepSide * (2.8 + rand(i * 11.3) * 1.9),
            scale: deepTree.scale * 1.15,
          });
        } else {
          const deepPalm = pickPalm(deepSide, i * 13.1 + 41);
          this.addSprite(i, {
            kind: deepPalm.kind,
            offset: deepSide * (2.65 + rand(i * 11.3) * 1.8),
            scale: 1.05 + rand(i * 12.7) * 1.0,
          });
        }
      }

      // 7. Low tropical bushes & neon mileposts hugging the verge
      if (i % 5 === 2) {
        this.addSprite(i, { kind: 'bush', offset: -(1.42 + rand(i * 14.1) * 0.4), scale: 1.0 });
        this.addSprite(i, { kind: 'bush', offset: 1.42 + rand(i * 15.3) * 0.4, scale: 1.0 });
      } else if (i % 24 === 12) {
        this.addSprite(i, { kind: 'column', offset: -1.36, scale: 1.05 });
        this.addSprite(i, { kind: 'column', offset: 1.36, scale: 1.05 });
      }
    }

    return {
      segments: this.segments,
      length: this.segments.length * SEGMENT_LENGTH,
    };
  }
}

/**
 * Builds an undulating 80s arcade loop featuring rolling hills, roller-coaster
 * crests, sweeping turns, and S-bends that seamlessly reconnects to y = 0.
 */
export function buildDemoTrack(): Track {
  const builder = new TrackBuilder();

  // Opening straightaway with gentle rise
  builder.addSection(25, 35, 25, 0, 14);
  // Sweeping right bend over a crest
  builder.addSection(30, 50, 30, 3.2, -26);
  // Roller-coaster double undulation
  builder.addSection(20, 20, 20, -2.0, 28);
  builder.addSection(20, 20, 20, 2.4, -30);
  // Wide high-speed left sweeper climbing a tall hill
  builder.addSection(35, 65, 35, -4.0, 42);
  // Fast downhill S-bend
  builder.addSection(25, 35, 25, 3.6, -24);
  builder.addSection(25, 35, 25, -3.4, -20);
  // Rolling bumps into a sweeping finish straight (returns smoothly to y = 0)
  builder.addSection(20, 25, 20, 2.0, 24);
  builder.addSection(25, 35, 25, 0, -8);

  return builder.build();
}
