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

    // Start/finish neon archway columns
    for (const idx of [2, 6]) {
      this.addSprite(idx, { kind: 'column', offset: -1.36, scale: 1.15 });
      this.addSprite(idx, { kind: 'column', offset: 1.36, scale: 1.15 });
    }

    // Lush, dense OutRun-style coastal roadside scenery (multi-depth groves, billboards & curve signs)
    for (let i = 8; i < this.segments.length; i++) {
      const seg = this.segments[i];

      // 1. Curve warning chevrons along the outside shoulder of sharp bends
      if (Math.abs(seg.curve) > 2.3 && i % 5 === 0) {
        if (seg.curve > 0) {
          // Right bend -> warning arrows on outer LEFT shoulder pointing right
          this.addSprite(i, { kind: 'chevronRight', offset: -1.32, scale: 0.85 });
        } else {
          // Left bend -> warning arrows on outer RIGHT shoulder pointing left
          this.addSprite(i, { kind: 'chevronLeft', offset: 1.32, scale: 0.85 });
        }
      }

      // 2. Frequent retro neon billboards along both sides
      if (i % 14 === 0) {
        const kind = billboards[Math.floor(i / 14) % billboards.length];
        const side = (Math.floor(i / 14) % 2 === 0 ? -1 : 1) * (1.62 + ((i * 3) % 4) * 0.14);
        this.addSprite(i, { kind, offset: side, scale: 1.25 });
      } else if (i % 42 === 21) {
        // Occasional paired billboards flanking a straight or crest
        const kind = billboards[(i + 1) % billboards.length];
        this.addSprite(i, { kind, offset: -1.72, scale: 1.2 });
        this.addSprite(i, { kind, offset: 1.72, scale: 1.2 });
      }

      // 3. Dense foreground towering palm & pine trees lining the highway
      if (i % 3 === 0) {
        const jitterL = ((i * 7) % 5) * 0.14;
        const jitterR = ((i * 11) % 5) * 0.14;
        this.addSprite(i, {
          kind: i % 9 === 0 ? 'pine' : 'palmLeft',
          offset: -1.55 - jitterL,
          scale: 1.45 + ((i * 5) % 4) * 0.12,
        });
        this.addSprite(i, {
          kind: i % 9 === 3 ? 'pine' : 'palmRight',
          offset: 1.55 + jitterR,
          scale: 1.45 + ((i * 3) % 4) * 0.12,
        });
      }

      // 4. Second deeper treeline layer further off the road for rich parallax depth
      if (i % 4 === 1) {
        const deepSide = i % 8 === 1 ? -1 : 1;
        this.addSprite(i, {
          kind: i % 12 === 1 ? 'pine' : deepSide < 0 ? 'palmLeft' : 'palmRight',
          offset: deepSide * (2.65 + ((i * 13) % 6) * 0.25),
          scale: 1.7,
        });
      }

      // 5. Low tropical bushes & neon mileposts hugging the verge
      if (i % 5 === 2) {
        this.addSprite(i, { kind: 'bush', offset: -1.42 - ((i * 3) % 3) * 0.18, scale: 1.0 });
        this.addSprite(i, { kind: 'bush', offset: 1.42 + ((i * 7) % 3) * 0.18, scale: 1.0 });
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
