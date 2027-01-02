import type { RoadSegment, SegmentPoint } from '../types';
import { FORK_SEPARATION, SCREEN_WIDTH } from './constants';
import type { DrawContext, GpuContext } from './pixiContext';
import { clamp, lerp } from './projection';
import { drawLedge } from './valley';
import { drawFarWater, drawWaterSlab, shoreAt } from './sea';

/**
 * The course beyond the draw distance, painted simply but truly: the same ground, shoreline and
 * road that will be drawn in full when you get there, so nothing changes as you reach it. (The
 * land beside it comes from drawSides.) Segments out there are a fraction of a pixel tall, so
 * they're gathered into slabs of a row or more.
 */
/** How far it goes (segments) */
export const FAR_DISTANCE = 1200;
/** Slabs are at least this many pixels tall */
const SLAB = 1.2;
/** The road from so far off: tarmac, and red and white kerbs run together */
const TARMAC = '#4c4760';
const KERB = '#d58f98';

/** Paints segments `from`..`to`. `project` places a segment on screen; every one reached is added to `out`. */
export function drawFarTrack(
  ctx: DrawContext,
  segAt: (n: number) => RoadSegment | undefined,
  project: (seg: RoadSegment, n: number) => void,
  from: number,
  to: number,
  clipY: number,
  horizon: number,
  hazeAt: (z: number) => void,
  out: RoadSegment[],
): void {
  const gpu = ctx as Partial<GpuContext>;
  let clip = clipY;
  let near: SegmentPoint | null = null;
  let nearShore = 0;
  let last: RoadSegment | null = null;
  for (let n = from; n < to; n++) {
    const seg = segAt(n);
    if (!seg) break;
    project(seg, n);
    seg.clip = clip;
    out.push(seg);
    last = seg;
    if (seg.p2.screen.y >= clip) {
      near = null;
      continue;
    }
    if (!near) {
      near = seg.p1;
      nearShore = shoreAt(seg, 'near');
    }
    if (clip - seg.p2.screen.y < SLAB) continue;
    hazeAt(seg.p1.camera.z);
    slab(ctx, gpu, seg, near, nearShore, clip);
    clip = seg.p2.screen.y;
    near = null;
  }
  // Whatever's left up to the horizon is more of the same
  const top = Math.floor(horizon);
  const bottom = Math.ceil(clip);
  if (!last || bottom <= top) return;
  const { x, w } = last.p2.screen;
  const z = last.p2.camera.z;
  hazeAt(z);
  ground(ctx, last, top, bottom, x, w, x, 0);
  const side = last.waterSide;
  const edge = shoreAt(last, 'far');
  if (side) drawFarWater(ctx, side, top, bottom, (s) => x + side * w * edge * s, w, z, hazeAt);
}

/** `xn`, `wn`: the road's middle and half-width at the bottom; `xf`, `wf` at the top */
function ground(ctx: DrawContext, seg: RoadSegment, top: number, bottom: number, xn: number, wn: number, xf: number, wf: number): void {
  const fill = (): void => {
    if (!drawLedge(ctx, seg, 1, 0, xn, wn, bottom, xf, wf, top)) ctx.fillRect(0, top, SCREEN_WIDTH, bottom - top);
  };
  ctx.globalAlpha = 1;
  ctx.fillStyle = seg.grassLight;
  fill();
  // The light and dark bands, run together
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = seg.grassDark;
  fill();
  ctx.globalAlpha = 1;
}

function slab(ctx: DrawContext, gpu: Partial<GpuContext>, seg: RoadSegment, near: SegmentPoint, nearShore: number, clip: number): void {
  const a = near.screen;
  const b = seg.p2.screen;
  const top = Math.floor(b.y);
  const bottom = Math.ceil(clip);
  // Where the near end is cut off by a crest
  const t = clamp((clip - b.y) / Math.max(0.001, a.y - b.y), 0, 1);
  const x = lerp(b.x, a.x, t);
  const w = lerp(b.w, a.w, t);
  ground(ctx, seg, top, bottom, x, w, b.x, b.w);
  if (seg.vergeRight && x < SCREEN_WIDTH) {
    ctx.fillStyle = seg.vergeRight.dark;
    ctx.fillRect(Math.max(0, x), top, SCREEN_WIDTH - Math.max(0, x), bottom - top);
  }
  if (seg.waterSide) drawWaterSlab(ctx, seg.waterSide, x, w, lerp(shoreAt(seg, 'far'), nearShore, t), bottom, b.x, b.w, shoreAt(seg, 'far'), top);
  if (!gpu.fillQuad) return;
  for (const way of seg.fork > 0 ? [-1, 1] : [0]) {
    const off = way * seg.fork * FORK_SEPARATION;
    ctx.fillStyle = KERB;
    gpu.fillQuad(x + w * (off - 1.06), bottom, b.x + b.w * (off - 1.06), top, b.x + b.w * (off + 1.06), top, x + w * (off + 1.06), bottom);
    ctx.fillStyle = TARMAC;
    gpu.fillQuad(x + w * (off - 0.94), bottom, b.x + b.w * (off - 0.94), top, b.x + b.w * (off + 0.94), top, x + w * (off + 0.94), bottom);
  }
}
