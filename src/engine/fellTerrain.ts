import type { RoadSegment, Route, SegmentPoint, SpriteAtlas } from '../types';
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT, SCREEN_WIDTH, SEGMENT_LENGTH } from './constants';
import type { DrawContext, GpuContext } from './pixiContext';
import { clamp, lerp } from './projection';

/**
 * The Lake District fells: hillsides that rise from beside the road and run along with it, so
 * they loom over you and drift by slowly, where a picture of a hill would rush past like a house.
 *
 * Every STEP segments each side of the road has a cross-section: ROWS points climbing from the
 * foot of the fell to its skyline. Neighbouring sections are joined by quads wearing one seamless
 * texture (assets/fellside.webp), whose top and bottom edges are ragged rock and grass.
 */
const STEP = 4;
/** The cross-section: how far across and up each point is (shares of the fell's width and height) */
const ACROSS = [0, 0.13, 0.32, 0.56, 0.8, 1] as const;
const UP = [0, 0.08, 0.29, 0.6, 0.87, 1] as const;
const ROWS = ACROSS.length;
/** The texture repeats after this many segments */
const REPEAT = 128;
/** Fells rise and fall into each other over this many segments (each way) where a zone starts or ends */
const BLEND = 60;
/** Nothing is drawn nearer than this (world units): it's all off the sides of the screen by then */
const NEAREST = 1500;

/** One side of the road: where the fell's foot is and how wide it is (road half-widths), and its height (world units) */
interface Fell {
  foot: number;
  width: number;
  height: number;
}
/** By zone name, [left, right] */
const FELLS: Readonly<Record<string, readonly [Fell, Fell]>> = {
  // Ullswater on the left, with fells across the water
  PATTERDALE: [{ foot: 6, width: 5, height: 20000 }, { foot: 3, width: 4.4, height: 16000 }],
  // The road squeezes between two fells
  'KIRKSTONE PASS': [{ foot: 2.7, width: 4.6, height: 18500 }, { foot: 2.7, width: 4.6, height: 18500 }],
};
/** On the inside of a bend the fell stands back and drops, so you can see round it */
const INSIDE_LOOK = 90;
const INSIDE_BACK = 4.2;
const INSIDE_DROP = 0.35;

interface Section {
  /** Offsets (road half-widths) and heights (world units): the left side's points, then the right's */
  x: Float32Array;
  h: Float32Array;
}
interface Strip {
  near: Section;
  far: Section;
  nearSeg: RoadSegment;
  /** Where it starts in the texture (0..1), and its light: folds facing you are brighter */
  u: number;
  shade: readonly [number, number];
  warmth: number;
}
/** Strips by the segment at their far end; and for props, the strip each segment is in */
const strips = new WeakMap<RoadSegment, Strip>();
const ground = new WeakMap<RoadSegment, { near: Section; far: Section; t: number }>();

/** Smooth 0..1 noise along the road */
function wave(at: number, seed: number): number {
  const i = Math.floor(at);
  const t = at - i;
  const hash = (n: number): number => {
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return lerp(hash(i), hash(i + 1), t * t * (3 - 2 * t));
}

export function installFells(route: Route): void {
  const road = route.segments;
  if (!road.some((s) => FELLS[s.zoneName])) return;
  const count = Math.floor((road.length - 1) / STEP) + 1;
  const sections: Section[] = [];
  for (let k = 0; k < count; k++) {
    const i = k * STEP;
    const x = new Float32Array(ROWS * 2);
    const h = new Float32Array(ROWS * 2);
    // Which way the road ahead bends: + right
    let bend = 0;
    for (let n = 0; n < INSIDE_LOOK; n += 6) bend += road[Math.min(road.length - 1, i + n)].curve / (INSIDE_LOOK / 6);
    for (const side of [0, 1] as const) {
      const dir = side ? 1 : -1;
      // The zone's fell, blended with its neighbours'
      let height = 0;
      let foot = 0;
      let width = 0;
      let found = 0;
      let total = 0;
      for (let n = -BLEND; n <= BLEND; n += 6) {
        total++;
        const seg = road[i + n];
        const fell = seg && seg.fork === 0 ? FELLS[seg.zoneName]?.[side] : undefined;
        if (!fell) continue;
        height += fell.height;
        foot += fell.foot;
        width += fell.width;
        found++;
      }
      foot = found ? foot / found : 6;
      width = found ? width / found : 6;
      const inside = clamp((bend * dir) / 2.6, 0, 1);
      // Long whalebacks with lesser tops along them
      const seed = side + 1;
      const tops = 0.52 + 0.4 * wave(i / 95, seed) + 0.16 * wave(i / 27, seed + 5);
      const peak = (height / total) * tops * (1 - INSIDE_DROP * inside);
      foot += INSIDE_BACK * inside + 0.5 * wave(i / 40, seed + 9);
      for (let r = 0; r < ROWS; r++) {
        // Spurs and gullies: each row wanders in and out, most on the open fellside
        const rough = r === 0 ? 0 : (wave(i / 17 + r * 0.35, seed + 13) - 0.5) * 0.15 + (wave(i / 6, seed + 20 + r) - 0.5) * 0.05;
        x[side * ROWS + r] = dir * (foot + width * (ACROSS[r] + rough * 0.8));
        h[side * ROWS + r] = peak * Math.max(0, UP[r] + (r === ROWS - 1 ? rough * 1.4 : rough * 0.5));
      }
    }
    sections.push({ x, h });
  }
  const highest = (s: Section): number => Math.max(...s.h);
  for (let k = 0; k + 1 < count; k++) {
    const near = sections[k];
    const far = sections[k + 1];
    if (highest(near) < 250 && highest(far) < 250) continue;
    const i = k * STEP;
    const shade = [0, 1].map((side) => {
      const a = near.x[side * ROWS + 3];
      const b = far.x[side * ROWS + 3];
      // Ground that closes in on the road ahead faces you, and catches the light
      return clamp(0.88 - (Math.abs(b) - Math.abs(a)) * 0.5, 0.72, 1);
    }) as [number, number];
    strips.set(road[i + STEP] ?? road[road.length - 1], {
      near, far, nearSeg: road[i], u: (i % REPEAT) / REPEAT, shade,
      warmth: road[i].zoneName === 'PATTERDALE' ? 0 : 1,
    });
    for (let n = 0; n < STEP; n++) ground.set(road[i + n], { near, far, t: n / STEP });
  }
}

const screenY = (p: SegmentPoint, height: number): number => p.screen.y - (height * p.screen.scale * SCREEN_HEIGHT) / 2;

/** Where the ground is at `offset` across the road (screen y), up on the fellside or level with the road */
export function fellPropY(seg: RoadSegment, offset: number): number {
  const g = ground.get(seg);
  if (!g) return seg.p1.screen.y;
  const from = offset < 0 ? 0 : ROWS;
  const away = Math.abs(offset);
  const at = (s: Section): number => {
    for (let r = 1; r < ROWS; r++) {
      const x0 = Math.abs(s.x[from + r - 1]);
      const x1 = Math.abs(s.x[from + r]);
      if (away <= x1) return lerp(s.h[from + r - 1], s.h[from + r], clamp((away - x0) / Math.max(0.01, x1 - x0), 0, 1));
    }
    return s.h[from + ROWS - 1];
  };
  return screenY(seg.p1, lerp(at(g.near), at(g.far), g.t));
}

/**
 * Draws the stretch of fell ending at `seg` (on both sides), if there is one. Called far to near
 * along with the scenery, before anything standing on or in front of it.
 */
export function drawFells(ctx: DrawContext, seg: RoadSegment, texture: SpriteAtlas['fellside'], alpha: number): void {
  const strip = strips.get(seg);
  if (!strip || alpha <= 0.01) return;
  const a = strip.nearSeg.p1;
  const b = seg.p1;
  // (Not on screen this frame if the two aren't a step apart: their positions are left over)
  if (a.camera.z < NEAREST || Math.abs(b.camera.z - a.camera.z - STEP * SEGMENT_LENGTH) > 1) return;
  const gpu = ctx as Partial<GpuContext>;
  const clipA = strip.nearSeg.clip;
  const clipB = seg.clip;
  const u0 = strip.u;
  const u1 = u0 + STEP / REPEAT;
  const halfWidth = Math.min(MAX_SCREEN_WIDTH, SCREEN_WIDTH);
  ctx.globalAlpha = alpha;
  for (const side of [0, 1] as const) {
    const s = strip.shade[side];
    const red = s * (strip.warmth ? 1 : 0.98);
    const green = s * (strip.warmth ? 0.93 : 1);
    const blue = s * (strip.warmth ? 0.9 : 0.96);
    for (let r = 0; r + 1 < ROWS; r++) {
      const j = side * ROWS + r;
      let ax = a.screen.x + a.screen.w * strip.near.x[j];
      let bx = b.screen.x + b.screen.w * strip.far.x[j];
      const ax1 = a.screen.x + a.screen.w * strip.near.x[j + 1];
      const bx1 = b.screen.x + b.screen.w * strip.far.x[j + 1];
      if (Math.max(ax, bx, ax1, bx1) < 0 || Math.min(ax, bx, ax1, bx1) > halfWidth) continue;
      let ay = screenY(a, strip.near.h[j]);
      let by = screenY(b, strip.far.h[j]);
      let ay1 = screenY(a, strip.near.h[j + 1]);
      let by1 = screenY(b, strip.far.h[j + 1]);
      // Hidden below a nearer crest in the road
      if (ay1 >= clipA && by1 >= clipB) continue;
      const v = 1 - r / (ROWS - 1);
      const v1 = 1 - (r + 1) / (ROWS - 1);
      let va = v;
      let vb = v;
      if (ay > clipA && ay1 < clipA) {
        const t = (ay - clipA) / (ay - ay1);
        ax = lerp(ax, ax1, t);
        ay = clipA;
        va = lerp(v, v1, t);
      }
      if (by > clipB && by1 < clipB) {
        const t = (by - clipB) / (by - by1);
        bx = lerp(bx, bx1, t);
        by = clipB;
        vb = lerp(v, v1, t);
      }
      // An end that's hidden altogether tapers to the crest, never over the road in front of it
      ay = Math.min(ay, clipA);
      ay1 = Math.min(ay1, clipA);
      by = Math.min(by, clipB);
      by1 = Math.min(by1, clipB);
      if (gpu.imageQuad) {
        gpu.imageQuad(texture, [ax, ay, bx, by, bx1, by1, ax1, ay1], [u0, va, u1, vb, u1, v1, u0, v1], red, green, blue);
      } else {
        ctx.fillStyle = r < 3 ? '#4f8a38' : '#6c7a50';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx1, by1);
        ctx.lineTo(ax1, ay1);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}
