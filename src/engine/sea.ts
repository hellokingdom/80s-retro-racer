import type { RoadSegment, Route, SpriteAtlas } from '../types';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';
import type { DrawContext, GpuContext } from './pixiContext';
import { clamp, lerp } from './projection';
import { wave } from './sideTerrain';

/**
 * The sea beside the road: clear shallows deepening to blue, swell rolling in, breakers that rise
 * and run up the beach, and wet sand where they've been. It's a few textured quads per segment
 * (assets/sides/sea*), laid from the shoreline outwards; all offsets are in road half-widths.
 */
/** Where the shallows end and it's all deep water */
const SHELF = 3.4;
export const SEA_DEEP = '#0a72a8';
const DEEP_RGB = [10, 114, 168] as const;
/** Far off the sea pales to the turquoise it has in the backdrops, so the two meet as one */
const FAR_RGB = [22, 176, 222] as const;
const farness = (z: number): number => {
  const t = clamp((z - 14000) / 60000, 0, 1);
  return t * (2 - t);
};
/** Swell: how much sea one length of the texture covers across, and segments per repeat along */
const SWELL = 6;
const SWELL_REPEAT = 84;
/** The pattern on the water drifts by at this share of your speed: at full speed it only flickers */
const SWELL_FLOW = 0.35;
const SURF_REPEAT = 40;
/** Swell gives way to distant ripples between these distances (world units): past them it would only shimmer */
const DETAIL_NEAR = 15000;
const DETAIL_FAR = 34000;
const WET_SAND = 'rgba(112, 74, 38, 0.3)';

const SANDY = new Set(['MIAMI BEACH', 'BOARDWALK', 'SURF COAST', 'COAST FORK', 'SHORE FORK', 'VOLCANIC ATOLL']);
/** Lakes and harbours: no breakers */
const CALM = new Set(['PATTERDALE', 'NEON CAUSEWAY']);

interface Shore {
  index: number;
  near: number;
  far: number;
  sandy: boolean;
  calm: boolean;
}
const shores = new WeakMap<RoadSegment, Shore>();

export function installSea(route: Route): void {
  const road = route.segments;
  // Beaches curve in and out in shallow coves
  const edge = (i: number, side: number): number | null => {
    const seg = road[i];
    if (!seg || seg.waterSide !== side) return null;
    return seg.waterEdge + (SANDY.has(seg.zoneName) && seg.fork === 0 ? coveAt(road, i) * 0.7 * wave(i / 38, 31) : 0);
  };
  road.forEach((seg, i) => {
    if (!seg.waterSide) return;
    const here = edge(i, seg.waterSide)!;
    shores.set(seg, {
      index: i,
      near: ((edge(i - 1, seg.waterSide) ?? here) + here) / 2,
      far: ((edge(i + 1, seg.waterSide) ?? here) + here) / 2,
      sandy: SANDY.has(seg.zoneName),
      calm: CALM.has(seg.zoneName),
    });
  });
}
/** Coves flatten out near a fork or the end of the beach */
function coveAt(road: RoadSegment[], i: number): number {
  let share = 1;
  for (let n = 10; n <= 60; n += 10) {
    for (const seg of [road[i - n], road[i + n]]) if (seg && (seg.fork > 0 || !SANDY.has(seg.zoneName))) share = Math.min(share, (n - 10) / 60);
  }
  return share;
}

let art: SpriteAtlas['sea'] | null = null;
let time = 0;
/** How far the water's pattern has been carried along with you (segments), and where you were last frame */
let carried = 0;
let lastAt = 0;
export function setSeaFrame(sea: SpriteAtlas['sea'], now: number, at: number): void {
  art = sea;
  time = now;
  // (A big jump is a new road or a restart)
  const moved = at - lastAt;
  if (Math.abs(moved) < 20) carried += moved * (1 - SWELL_FLOW);
  lastAt = at;
}

const corners = [0, 0, 0, 0, 0, 0, 0, 0];
const uvs = [0, 0, 0, 0, 0, 0, 0, 0];

/** Paints this segment's sea down to `clipY`. False if it can't (no shore here, or the 2D fallback). */
export function drawSea(ctx: DrawContext, seg: RoadSegment, clipY: number): boolean {
  const shore = shores.get(seg);
  const gpu = ctx as Partial<GpuContext>;
  if (!shore || !art || !gpu.imageQuad || !gpu.fillQuad) return false;
  const a = seg.p1;
  const b = seg.p2;
  const span = a.screen.y - b.screen.y;
  // Whole rows, like the ground it's painted over
  const top = Math.max(0, Math.floor(b.screen.y));
  const bottom = Math.min(SCREEN_HEIGHT, Math.ceil(Math.min(a.screen.y, clipY)));
  if (bottom <= top || span <= 0.0001) return true;
  // How far each of those rows is from the far end (0) to the near end (1)
  const tf = clamp((top - b.screen.y) / span, 0, 1);
  const tn = clamp((bottom - b.screen.y) / span, 0, 1);
  const side = seg.waterSide;
  const xAt = (t: number, offset: number): number =>
    lerp(b.screen.x, a.screen.x, t) + side * lerp(b.screen.w, a.screen.w, t) * offset;
  const place = (n0: number, n1: number, f0: number, f1: number): boolean => {
    // Offsets from the shoreline at the segment's near end (n) and far end (f)
    const edgeF = lerp(shore.far, shore.near, tf);
    const edgeN = lerp(shore.far, shore.near, tn);
    corners[0] = xAt(tn, edgeN + lerp(f0, n0, tn)); corners[1] = bottom;
    corners[2] = xAt(tf, edgeF + lerp(f0, n0, tf)); corners[3] = top;
    corners[4] = xAt(tf, edgeF + lerp(f1, n1, tf)); corners[5] = top;
    corners[6] = xAt(tn, edgeN + lerp(f1, n1, tn)); corners[7] = bottom;
    return side > 0
      ? Math.min(corners[0], corners[2]) < SCREEN_WIDTH && Math.max(corners[4], corners[6]) > 0
      : Math.max(corners[0], corners[2]) > 0 && Math.min(corners[4], corners[6]) < SCREEN_WIDTH;
  };
  const image = (picture: HTMLCanvasElement, repeat: number, v0: number, v1: number, shift = 0): void => {
    const along = (shore.index - shift) / repeat;
    // (Kept inside one copy of the picture: on phones it can't wrap)
    const u = Math.min(1 - 1 / repeat, along - Math.floor(along));
    const uf = u + (1 - tf) / repeat;
    const un = u + (1 - tn) / repeat;
    uvs[0] = un; uvs[1] = v0; uvs[2] = uf; uvs[3] = v0;
    uvs[4] = uf; uvs[5] = v1; uvs[6] = un; uvs[7] = v1;
    gpu.imageQuad!(picture, corners, uvs, 1, 1, 1);
  };
  const i = shore.index;
  const before = ctx.globalAlpha;

  // The water's edge washes up and down the beach, here before there
  const reach = shore.sandy ? 0.4 : shore.calm ? 0.05 : 0.14;
  const wash = (at: number): number => 0.1 - reach * (0.5 + 0.5 * Math.sin(time * 0.95 + 5 * wave(at / 16, 41)));
  const w0 = wash(i);
  const w1 = wash(i + 1);
  if (shore.sandy && place(0.1 - reach * 1.15, 0.2, 0.1 - reach * 1.15, 0.2)) {
    ctx.fillStyle = WET_SAND;
    gpu.fillQuad(corners[0], corners[1], corners[2], corners[3], corners[4], corners[5], corners[6], corners[7]);
  }
  // Deep water to the edge of the screen, then the shelf
  place(SHELF - 0.02, SHELF, SHELF - 0.02, SHELF);
  const end = side > 0 ? SCREEN_WIDTH + 1 : -1;
  if (side > 0 ? Math.min(corners[0], corners[2]) < end : Math.max(corners[0], corners[2]) > end) {
    corners[4] = side > 0 ? Math.max(end, corners[2]) : Math.min(end, corners[2]);
    corners[6] = side > 0 ? Math.max(end, corners[0]) : Math.min(end, corners[0]);
    ctx.fillStyle = SEA_DEEP;
    gpu.fillQuad(corners[0], corners[1], corners[2], corners[3], corners[4], corners[5], corners[6], corners[7]);
  }
  if (place(w0, SHELF, w1, SHELF)) image(art.ramp, SURF_REPEAT, 0, 1);

  const z = a.camera.z;
  const paler = farness(z);
  if (paler > 0.02) {
    place(w0, SHELF, w1, SHELF);
    if (side > 0 ? Math.min(corners[0], corners[2]) < end : Math.max(corners[0], corners[2]) > end) {
      gpu.fillRGBA?.(FAR_RGB[0], FAR_RGB[1], FAR_RGB[2], paler);
      const to = (x: number): number => (side > 0 ? Math.max(end, x) : Math.min(end, x));
      gpu.fillQuad(corners[0], corners[1], corners[2], corners[3], to(corners[2]), corners[3], to(corners[0]), corners[1]);
    }
  }
  const detail = 1 - clamp((z - DETAIL_NEAR) / (DETAIL_FAR - DETAIL_NEAR), 0, 1);
  if (detail > 0.02) {
    // Swell rolling in (the texture holds the pattern twice over, so it can slide round)
    ctx.globalAlpha = before * detail * (shore.calm ? 0.35 : 0.42);
    const slide = ((time * (shore.calm ? 0.02 : 0.055)) % 1) * 0.5;
    for (let n = 0; n < 3; n++) {
      const from = 0.25 + n * SWELL;
      if (!place(from, from + SWELL, from, from + SWELL)) break;
      image(art.detail, SWELL_REPEAT, slide, slide + 0.5, carried);
    }
    // Two breakers on their way in: they rise, whiten, and spend themselves on the sand
    if (!shore.calm) {
      for (let n = 0; n < 2; n++) {
        const phase = (at: number): number => time * 0.12 + n / 2 + 0.35 * wave(at / 30, 51 + n);
        const p = phase(i) - Math.floor(phase(i));
        const pf = p + phase(i + 1) - phase(i);
        ctx.globalAlpha = before * detail * Math.pow(Math.sin(Math.PI * clamp(p, 0, 1)), 0.7);
        const o0 = 0.15 + 2.5 * (1 - p);
        const o1 = 0.15 + 2.5 * (1 - pf);
        if (place(o0, o0 + 0.25 + 0.5 * p, o1, o1 + 0.25 + 0.5 * pf)) image(art.surf, SURF_REPEAT, 0, 1);
      }
    }
  }
  if (detail < 0.98) {
    place(1, 2, 1, 2);
    ctx.globalAlpha = before * (1 - detail) * RIPPLE_ALPHA;
    ripples(gpu, side > 0 ? Math.max(corners[0], corners[2]) : Math.min(corners[0], corners[2]), side, top, bottom);
  }
  // Foam along the water's edge, all the way to the horizon
  ctx.globalAlpha = before * (shore.calm ? 0.55 : 0.95);
  const lace = shore.sandy ? 0.75 : 0.4;
  if (place(w0 - 0.06, w0 + lace, w1 - 0.06, w1 + lace)) image(art.surf, SURF_REPEAT, 0, 1);
  ctx.globalAlpha = before;
  return true;
}

/** Distant water: ripples and glints fixed to the screen's rows, so every far segment and the horizon join up */
const RIPPLE_ALPHA = 0.3;
const RIPPLE_WIDE = 620;
const RIPPLE_TALL = 88;
function ripples(gpu: Partial<GpuContext>, shoreX: number, side: number, top: number, bottom: number): void {
  const from = side > 0 ? Math.max(0, shoreX) : 0;
  const to = side > 0 ? SCREEN_WIDTH : Math.min(SCREEN_WIDTH, shoreX);
  const drift = ((time * 0.006) % 1) * RIPPLE_WIDE;
  // (The texture holds the pattern twice over from top to bottom: each half is RIPPLE_TALL rows)
  for (let y0 = top; y0 < bottom; ) {
    const y1 = Math.min(bottom, (Math.floor(y0 / RIPPLE_TALL) + 1) * RIPPLE_TALL);
    const v0 = ((y0 / RIPPLE_TALL) % 1) / 2;
    const v1 = v0 + (y1 - y0) / RIPPLE_TALL / 2;
    for (let left = -drift; left < to; left += RIPPLE_WIDE) {
      const l = Math.max(from, left);
      const r = Math.min(to, left + RIPPLE_WIDE);
      if (r <= l) continue;
      const ul = (l - left) / RIPPLE_WIDE;
      const ur = (r - left) / RIPPLE_WIDE;
      corners[0] = l; corners[1] = y1; corners[2] = r; corners[3] = y1;
      corners[4] = r; corners[5] = y0; corners[6] = l; corners[7] = y0;
      uvs[0] = ul; uvs[1] = v1; uvs[2] = ur; uvs[3] = v1;
      uvs[4] = ur; uvs[5] = v0; uvs[6] = ul; uvs[7] = v0;
      gpu.imageQuad!(art!.detail, corners, uvs, 1, 1, 1);
    }
    y0 = y1;
  }
}

/** Where the sea starts at the far end of a segment (road half-widths from the centre) */
export const shoreAt = (seg: RoadSegment, end: 'near' | 'far'): number => shores.get(seg)?.[end] ?? seg.waterEdge;

/** Far water between two distances (near end at row `bottom`, far end at row `top`), from the shoreline out */
export function drawWaterSlab(
  ctx: DrawContext, side: number,
  xn: number, wn: number, edgeN: number, bottom: number,
  xf: number, wf: number, edgeF: number, top: number,
): void {
  const gpu = ctx as Partial<GpuContext>;
  const sn = xn + side * wn * edgeN;
  const sf = xf + side * wf * edgeF;
  const out = side > 0 ? SCREEN_WIDTH + 1 : -1;
  if (!art || !gpu.imageQuad || !gpu.fillQuad || !gpu.fillRGBA) return;
  if (side > 0 ? Math.min(sn, sf) >= out : Math.max(sn, sf) <= out) return;
  const reach = (at: number): number => (side > 0 ? Math.min(at, out) : Math.max(at, out));
  gpu.fillRGBA(FAR_RGB[0], FAR_RGB[1], FAR_RGB[2], 1);
  gpu.fillQuad(reach(sn), bottom, reach(sf), top, out, top, out, bottom);
  ctx.globalAlpha = RIPPLE_ALPHA;
  ripples(gpu, side > 0 ? Math.max(sn, sf) : Math.min(sn, sf), side, top, bottom);
  // The foam, run together into a line
  ctx.globalAlpha = 0.6;
  gpu.fillRGBA(235, 250, 255, 1);
  gpu.fillQuad(sn, bottom, sf, top, sf + side * wf * 0.35, top, sn + side * wn * 0.35, bottom);
  ctx.globalAlpha = 1;
}

/** Rows of far water, from the horizon (0) to the end of the road (1) */
const FAR_ROWS = [0, 0.06, 0.14, 0.25, 0.4, 0.6, 0.8, 1];
/**
 * Open water from the end of the drawn road (`bottom`) to the horizon (`top`), past the shoreline
 * given by `shoreX`. `w` and `z`: the road's half-width and distance where it ends.
 */
export function drawFarWater(
  ctx: DrawContext, side: number, top: number, bottom: number,
  shoreX: (s: number) => number, w: number, z: number, hazeAt: (z: number) => void,
): void {
  const gpu = ctx as Partial<GpuContext>;
  if (!art || !gpu.imageQuad || !gpu.fillQuad || !gpu.fillRGBA) return;
  const edge = side > 0 ? SCREEN_WIDTH + 1 : -1;
  const reach = (at: number): number => (side > 0 ? Math.min(at, edge) : Math.max(at, edge));
  for (let k = 0; k + 1 < FAR_ROWS.length; k++) {
    const s0 = FAR_ROWS[k];
    const s1 = FAR_ROWS[k + 1];
    // Whole rows, so strips never overlap or leave a gap
    const y0 = Math.round(lerp(top, bottom, s0));
    const y1 = Math.round(lerp(top, bottom, s1));
    if (y1 <= y0) continue;
    const far = z / ((s0 + s1) / 2);
    hazeAt(far);
    const x0 = shoreX(s0);
    const x1 = shoreX(s1);
    const mix = farness(far);
    gpu.fillRGBA(lerp(DEEP_RGB[0], FAR_RGB[0], mix), lerp(DEEP_RGB[1], FAR_RGB[1], mix), lerp(DEEP_RGB[2], FAR_RGB[2], mix), 1);
    gpu.fillQuad(reach(x1), y1, reach(x0), y0, edge, y0, edge, y1);
    ctx.globalAlpha = RIPPLE_ALPHA * Math.min(1, s1 * 2.5);
    ripples(gpu, side > 0 ? Math.max(x0, x1) : Math.min(x0, x1), side, y0, y1);
    // The shallows and the foam carry on along the shore
    const along = (picture: HTMLCanvasElement, from: number, to: number, alpha: number): void => {
      corners[0] = x1 + side * w * s1 * from; corners[1] = y1;
      corners[2] = x0 + side * w * s0 * from; corners[3] = y0;
      corners[4] = x0 + side * w * s0 * to; corners[5] = y0;
      corners[6] = x1 + side * w * s1 * to; corners[7] = y1;
      uvs[0] = 1; uvs[1] = 0; uvs[2] = 0; uvs[3] = 0;
      uvs[4] = 0; uvs[5] = 1; uvs[6] = 1; uvs[7] = 1;
      ctx.globalAlpha = alpha;
      gpu.imageQuad!(picture, corners, uvs, 1, 1, 1);
    };
    along(art.ramp, 0, SHELF, 1 - mix);
    along(art.surf, -0.06, 0.55, 0.9);
    ctx.globalAlpha = 1;
  }
}
