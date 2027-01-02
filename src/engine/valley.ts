import type { RoadSegment, Route, SpriteAtlas } from '../types';
import { CAMERA_DEPTH, SCREEN_HEIGHT, SCREEN_WIDTH, SEGMENT_LENGTH } from './constants';
import type { DrawContext, GpuContext } from './pixiContext';
import { clamp, lerp } from './projection';
import { wave } from './sideTerrain';

/**
 * Alpine cliff roads: on one side the ground stops at a steel barrier and falls away to a valley
 * far below. The valley is real ground: one picture of fields, woods, a river and towns, repeated
 * over rolling hills (tools/cliffs/paint.py), that slides under you and turns as you do. The road
 * is a ledge painted over it, with a rock face below its edge that shows where it bends out ahead.
 */
/** Which side falls away (-1 left, 1 right), by zone name */
const DROP_SIDE: Readonly<Record<string, -1 | 1>> = { CLIFFS: 1, BALCONY: -1 };
/** Where the ground stops and where the barrier stands (road half-widths), and how tall it is (world units) */
const EDGE = 1.64;
const BARRIER = 1.43;
const BARRIER_TALL = 560;
/** Segments per length of barrier */
const BARRIER_SPAN = 4;
/** The car's middle can't get closer to the barrier's line than this */
export const BARRIER_LIMIT = 1.24;
/** Where the drop changes sides, the edge swings out past the meadows of a col: how far, and over how many segments */
const COL_WIDE = 26;
const COL = [30, 190] as const;
/** Scenery on the wall's side stays within this (road half-widths) */
const WALL_FOOT = 2.6;
/** The barrier stops where the edge is further off than this */
const BARRIER_EDGE = 2.3;

interface Ledge {
  /** Distance to the edge at each end of the segment, on the left and the right (Infinity: no drop) */
  near: [number, number];
  far: [number, number];
  index: number;
  /** How far out the face below the edge is at each step down, at the near end (left's steps, then right's) */
  face: Float32Array;
  next: Ledge | null;
}
const ledges = new WeakMap<RoadSegment, Ledge>();

export function installValley(route: Route): void {
  const road = route.segments;
  if (!road.some((s) => DROP_SIDE[s.zoneName])) return;
  // Segments to the nearest ground that doesn't fall away on this side
  const away = ([-1, 1] as const).map((side) => {
    const d = road.map((s) => (DROP_SIDE[s.zoneName] === side ? Infinity : 0));
    for (let i = 1; i < d.length; i++) d[i] = Math.min(d[i], d[i - 1] + 1);
    for (let i = d.length - 2; i >= 0; i--) d[i] = Math.min(d[i], d[i + 1] + 1);
    return d;
  });
  const edge = (i: number, side: 0 | 1): number => {
    const d = away[side][clamp(i, 0, road.length - 1)];
    if (d === 0) return Infinity;
    const t = clamp((d - COL[0]) / (COL[1] - COL[0]), 0, 1);
    return EDGE + COL_WIDE * Math.pow(1 - t, 3) + 0.16 * (wave(i / 7, 61 + side) - 0.5);
  };
  let before: Ledge | null = null;
  road.forEach((seg, i) => {
    const face = new Float32Array(FACE_OUT.length * 2).map((_, n) => {
      const side = n < FACE_OUT.length ? 0 : 1;
      const k = n % FACE_OUT.length;
      return FACE_OUT[k] + (wave(i / 9 + k * 0.4, 71 + side) - 0.5) * 0.5 * k;
    });
    const ledge: Ledge = { face, next: null, near: [edge(i, 0), edge(i, 1)], far: [edge(i + 1, 0), edge(i + 1, 1)], index: i };
    if (before) before.next = ledge;
    before = ledge;
    ledges.set(seg, ledge);
    seg.sprites = seg.sprites.filter((p) => {
      if (p.offset === 0) return true;
      const side = p.offset < 0 ? 0 : 1;
      // Bend signs stand just behind the barrier; nothing else stands between it and thin air
      if (ledge.near[side] < BARRIER_EDGE) {
        if (!p.kind.startsWith('chevron')) return false;
        p.offset = Math.sign(p.offset) * (BARRIER + 0.07);
        return true;
      }
      // Nor up on the wall, whose skyline is too broken to stand on
      if (ledge.near[side] === Infinity && p.kind !== 'waterfall' && Math.abs(p.offset) > WALL_FOOT) return false;
      return Math.abs(p.offset) < ledge.near[side] - 0.08;
    });
    for (const side of [0, 1] as const) if (ledge.near[side] < BARRIER_EDGE) plantSlope(road, i, side);
  });
}

/** Woods on the slope below the barrier: how thick (0..1), and the nearest and farthest they stand (road half-widths) */
const WOODS = 0.66;
const SLOPE = [1.78, 2.75] as const;
const TREE_EVERY = 4;
/** They come in clumps, with gaps to see the valley through. Where the road bends round over the drop they keep low, so you can see it. */
function plantSlope(road: RoadSegment[], i: number, side: 0 | 1): void {
  if (i % TREE_EVERY || wave(i / 34, 83 + side) * 0.75 + wave(i / 11, 87 + side) * 0.25 > WOODS) return;
  const dir = side ? 1 : -1;
  let bend = 0;
  for (let n = 0; n < 100; n += 10) bend = Math.max(bend, road[Math.min(road.length - 1, i + n)].curve * dir);
  const open = clamp((bend - 0.5) / 1.5, 0, 1);
  const at = lerp(SLOPE[0] + 0.45 * open, SLOPE[1], Math.pow(wave(i * 0.77, 91 + side), 1.4));
  road[i].sprites.unshift({ kind: 'pine', offset: dir * at, scale: (0.8 + 0.5 * wave(i * 0.91, 95 + side)) * (1 - 0.3 * open) });
}
/** How far below the road (world units) something at `offset` stands: 0 unless it's on the slope past the edge */
export function slopeDepth(seg: RoadSegment, offset: number): number {
  const ledge = ledges.get(seg);
  const away = Math.abs(offset);
  if (!ledge || away <= ledge.near[offset < 0 ? 0 : 1]) return 0;
  return ((away - ledge.near[offset < 0 ? 0 : 1]) * FACE_DOWN[1]) / FACE_OUT[1] + 150;
}

/** Turns the haze colour (in place) into the valley's blue mist */
export function tintMist(rgb: [number, number, number]): void {
  for (let i = 0; i < 3; i++) rgb[i] *= lerp(1, HAZE_BLUE[i] / 255, 0.55);
}
/** How thick haze gets on the far road and walls of a cliff road: as much as the valley they stand over */
export const CLIFF_HAZE = 0.78;

/** The side of the road with a drop right beside it here (-1 left, 1 right), or 0 */
export const valleySide = (seg: RoadSegment): -1 | 0 | 1 => (barrierAt(seg, 1) ? 1 : barrierAt(seg, -1) ? -1 : 0);

export const hasValley = (seg: RoadSegment): boolean => ledges.has(seg);
/** Is there a barrier on this side (-1 left, 1 right) of the road here? */
export const barrierAt = (seg: RoadSegment, side: number): boolean => (ledges.get(seg)?.near[side < 0 ? 0 : 1] ?? Infinity) < BARRIER_EDGE;

// ---------------------------------------------------------------------------- the valley floor

/** World units per repeat of the valley's picture, the height of its floor, and how high its hills rise */
const TILE = 160000;
const FLOOR = -24000;
const RELIEF = 7000;
/** The ground's split into squares this big, and split again (up to three times) nearer to you */
const CELL = TILE / 4;
const SPLIT = [240000, 95000, 36000] as const;
const REACH = 400000;
/** Haze over the valley: how thick it is right below you and far off (0..1), and how quickly it builds up between */
const HAZE_LEAST = 0.28;
const HAZE_MOST = 1;
const HAZE = 85000;
/** A bank of mist lies along the horizon, this far above it and below (pixels), hiding the feet of the peaks */
const MIST = [52, 46] as const;
/** The haze is the sky's colour at the horizon, tinted towards this blue */
const HAZE_BLUE = [120, 176, 214] as const;
/** Towns: where they are in the picture (see paint.py), and how wide (world units) */
const TOWNS = [205 / 1024, 545 / 1024, 845 / 1024] as const;
const TOWN_WIDE = 21000;
const TOWN_REACH = 260000;
const TAU = Math.PI * 2;
const river = (v: number): number => 0.5 + 0.12 * Math.sin(TAU * v) + 0.045 * Math.sin(2 * TAU * v + 1);

/** Heights (0..1) at GRID x GRID points over the picture: the same lie of the land as in paint.py */
const GRID = 32;
const heights = new Float32Array(GRID * GRID);
for (let j = 0; j < GRID; j++) {
  for (let i = 0; i < GRID; i++) {
    const u = i / GRID;
    const v = j / GRID;
    const off = u - river(v) + 0.5;
    const d = Math.abs(off - Math.floor(off) - 0.5) * 2;
    const rise = d * d * (3 - 2 * d);
    heights[j * GRID + i] = clamp(0.62 * rise + (0.06 + 0.34 * rise) * (0.5 + 0.5 * Math.sin(TAU * (3 * u + v)) * Math.sin(TAU * (2 * v - u) + 1)), 0, 1);
  }
}

/**
 * How much the peaks over the valley swing round in bends, as a share of other backdrops' mountains:
 * with nothing in front of them but the valley, which turns with them, the full amount is dizzying
 */
export const PEAKS_TURN = 0.35;

export interface ValleyView {
  /** Camera: height, and how much the picture tips (see projectPoint) */
  camY: number;
  depth: number;
  pitch: number;
  /** Which way you're heading, in the far mountains' pixels */
  turned: number;
  /** Distance along the course (world units), and across the road */
  position: number;
  across: number;
  horizon: number;
  haze: readonly [number, number, number];
}
/** Where you are over the valley, and where you were along the course last frame */
let hereX = 0;
let hereZ = 0;
let lastPosition = 0;

const corners = [0, 0, 0, 0, 0, 0, 0, 0];
const uvs = [0, 0, 0, 0, 0, 0, 0, 0];
const px = [0, 0, 0, 0];
const py = [0, 0, 0, 0];

/** Paints everything below the horizon as valley. False if it can't (the 2D fallback). */
export function drawValley(ctx: DrawContext, art: SpriteAtlas['sides'], view: ValleyView): boolean {
  const gpu = ctx as Partial<GpuContext>;
  if (!gpu.imageQuad || !gpu.fillQuad || !gpu.setFog) return false;
  const heading = view.turned / (CAMERA_DEPTH * (SCREEN_HEIGHT * 8) / 9);
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const moved = view.position - lastPosition;
  lastPosition = view.position;
  // (A big jump is a restart. Kept small, or it would lose precision over a long drive.)
  if (Math.abs(moved) < 20 * SEGMENT_LENGTH) {
    hereX = (hereX + moved * sin) % TILE;
    hereZ = (hereZ + moved * cos) % TILE;
  }
  const camX = hereX + view.across * cos;
  const camZ = hereZ - view.across * sin;
  const midX = SCREEN_WIDTH / 2;
  const midY = SCREEN_HEIGHT / 2;
  const fx = (view.depth * midY * 16) / 9;
  const fy = view.depth * midY;
  const [r, g, b] = view.haze;
  const haze = (z: number): void => gpu.setFog!(r, g, b, lerp(HAZE_MOST, HAZE_LEAST, Math.exp(-z / HAZE)));

  // Under it all, the haze the far side fades into
  haze(REACH);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#6f9a5c';
  ctx.fillRect(0, Math.floor(view.horizon), SCREEN_WIDTH, SCREEN_HEIGHT - Math.floor(view.horizon));

  /** Distance ahead of a point on the ground */
  const ahead = (x: number, z: number): number => (x - camX) * sin + (z - camZ) * cos;
  const sideways = (x: number, z: number): number => (x - camX) * cos - (z - camZ) * sin;
  const rowAt = (z: number, h: number): number => midY - (fy / z) * (FLOOR + h * RELIEF - view.camY - z * view.pitch);
  // Squares are drawn far to near along both axes
  const cell = (x: number, z: number, size: number, level: number): void => {
    const half = size / 2;
    const far = ahead(x + half, z + half);
    const reach = half * (Math.abs(sin) + Math.abs(cos));
    if (far + reach < 5000 || far > REACH) return;
    // Off the side of the screen?
    const wide = sideways(x + half, z + half);
    if (Math.abs(wide) - reach > (Math.max(1, far + reach) * midX) / fx) return;
    if (level < SPLIT.length && far < SPLIT[level]) {
      const x0 = sin > 0 ? half : 0;
      const z0 = cos > 0 ? half : 0;
      for (const dz of [z0, half - z0]) for (const dx of [x0, half - x0]) cell(x + dx, z + dz, half, level + 1);
      return;
    }
    const step = Math.round((size / TILE) * GRID);
    const i = Math.round((((x % TILE) + TILE) % TILE) / TILE * GRID);
    const j = Math.round((((z % TILE) + TILE) % TILE) / TILE * GRID);
    for (let k = 0; k < 4; k++) {
      const di = k === 1 || k === 2 ? 1 : 0;
      const dj = k > 1 ? 1 : 0;
      const at = ahead(x + di * size, z + dj * size);
      if (at < 1500) return;
      px[k] = midX + (fx / at) * sideways(x + di * size, z + dj * size);
      py[k] = rowAt(at, heights[((j + dj * step) % GRID) * GRID + ((i + di * step) % GRID)]);
    }
    if (Math.min(py[0], py[1], py[2], py[3]) > SCREEN_HEIGHT) return;
    const u0 = (i % GRID) / GRID;
    const v0 = (j % GRID) / GRID;
    const s = step / GRID;
    for (let k = 0; k < 4; k++) {
      corners[k * 2] = px[k];
      corners[k * 2 + 1] = py[k];
      uvs[k * 2] = u0 + (k === 1 || k === 2 ? s : 0);
      uvs[k * 2 + 1] = v0 + (k > 1 ? s : 0);
    }
    haze(far);
    gpu.imageQuad!(art.valley, corners, uvs, 1, 1, 1);
  };
  const cells = Math.ceil(REACH / CELL);
  const baseX = Math.floor(camX / CELL);
  const baseZ = Math.floor(camZ / CELL);
  const wayX = sin > 0 ? -1 : 1;
  const wayZ = cos > 0 ? -1 : 1;
  for (let j = -cells; j <= cells; j++) {
    for (let i = -cells; i <= cells; i++) cell((baseX - i * -wayX) * CELL, (baseZ - j * -wayZ) * CELL, CELL, 0);
  }

  // Towns stand up off the picture
  const towns: [z: number, x: number, h: number, kind: number][] = [];
  const tiles = Math.ceil(TOWN_REACH / TILE);
  for (let tz = -tiles; tz <= tiles; tz++) {
    for (let tx = -tiles; tx <= tiles; tx++) {
      TOWNS.forEach((v, kind) => {
        const u = river(v) + 62 / 1024;
        const x = (Math.floor(camX / TILE) + tx + u) * TILE;
        const z = (Math.floor(camZ / TILE) + tz + v) * TILE;
        const at = ahead(x, z);
        if (at < 7000 || at > TOWN_REACH) return;
        const h = heights[Math.round(v * GRID) * GRID + Math.round(u * GRID)];
        towns.push([at, sideways(x, z), h, kind]);
      });
    }
  }
  towns.sort((p, q) => q[0] - p[0]);
  for (const [z, x, h, kind] of towns) {
    const w = (TOWN_WIDE * fx) / z;
    const sx = midX + (fx / z) * x;
    const sy = rowAt(z, h) + w * 0.12;
    if (sx + w / 2 < 0 || sx - w / 2 > SCREEN_WIDTH) continue;
    haze(z);
    // Fading in from the distance, they never pop up
    ctx.globalAlpha = clamp((TOWN_REACH - z) / 120000, 0, 1);
    ctx.drawImage(art.village, kind * 256, 0, 256, 160, sx - w / 2, sy - (w * 160) / 256, w, (w * 160) / 256);
  }
  ctx.globalAlpha = 1;

  gpu.setFog(0, 0, 0, 0);
  const top = view.horizon - MIST[0];
  const tall = MIST[0] + MIST[1];
  const mist = ctx.createLinearGradient(0, top, 0, top + tall);
  const colour = `${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;
  mist.addColorStop(0, `rgba(${colour}, 0)`);
  mist.addColorStop((MIST[0] - 14) / tall, `rgba(${colour}, 0.7)`);
  mist.addColorStop(MIST[0] / tall, `rgba(${colour}, 1)`);
  mist.addColorStop(1, `rgba(${colour}, 0)`);
  ctx.fillStyle = mist;
  ctx.fillRect(0, top, SCREEN_WIDTH, tall);
  return true;
}

// ---------------------------------------------------------------------------- the ledge

/**
 * Fills the road's ground between two rows, stopping at the drop. `xn`, `wn`: the road's middle and
 * half-width at the bottom row; `xf`, `wf` at the top one. False if the ground doesn't stop here.
 */
export function drawLedge(
  ctx: DrawContext, seg: RoadSegment, tn: number, tf: number,
  xn: number, wn: number, bottom: number, xf: number, wf: number, top: number,
): boolean {
  const ledge = ledges.get(seg);
  const gpu = ctx as Partial<GpuContext>;
  if (!ledge || !gpu.fillQuad || !gpu.imageQuad) return false;
  const edgeAt = (side: 0 | 1, t: number): number => lerp(ledge.far[side], ledge.near[side], t);
  const open = (side: 0 | 1): boolean => Number.isFinite(ledge.near[side]) && Number.isFinite(ledge.far[side]);
  const out = (side: 0 | 1, x: number, w: number, t: number): number =>
    open(side) ? clamp(x + (side ? 1 : -1) * w * edgeAt(side, t), -1, SCREEN_WIDTH + 1) : side ? SCREEN_WIDTH + 1 : -1;
  const ln = out(0, xn, wn, tn);
  const lf = out(0, xf, wf, tf);
  const rn = out(1, xn, wn, tn);
  const rf = out(1, xf, wf, tf);
  gpu.fillQuad(ln, bottom, lf, top, rf, top, rn, bottom);
  return true;
}
/** A stony rim along the edge, over the ledge's ground */
export function drawRim(
  ctx: DrawContext, seg: RoadSegment, tn: number, tf: number,
  xn: number, wn: number, bottom: number, xf: number, wf: number, top: number,
): void {
  const ledge = ledges.get(seg);
  const gpu = ctx as Partial<GpuContext>;
  if (!ledge || !gpu.fillQuad) return;
  ctx.fillStyle = seg.isLight ? '#a7a795' : '#8d8f82';
  for (const side of [0, 1] as const) {
    if (!Number.isFinite(ledge.near[side]) || !Number.isFinite(ledge.far[side])) continue;
    const dir = side ? 1 : -1;
    const en = lerp(ledge.far[side], ledge.near[side], tn);
    const ef = lerp(ledge.far[side], ledge.near[side], tf);
    const a = xn + dir * wn * (en - 0.13);
    const b = xf + dir * wf * (ef - 0.13);
    gpu.fillQuad(a, bottom, b, top, xf + dir * wf * ef, top, xn + dir * wn * en, bottom);
  }
}

/**
 * Under the edge: a wooded shoulder, then the rock face. How far out (road half-widths) and down
 * (world units) it goes in steps, and the stretch of the picture each step wears
 */
const FACE_OUT = [0, 1.15, 1.45, 2.2, 4.4];
const FACE_DOWN = [0, 2500, 9000, 17500, 30000];
const FACE_V = [[0.56, 0.68], [0.02, 0.26], [0.26, 0.56], [0.56, 1]] as const;
/** Nearer than this (world units) the shoulder shows over the barrier even where the road runs straight */
const SHOULDER_NEAR = 16000;
const FACE_REPEAT = 128;

/** Draws the face below `seg`'s edge where it can be seen: where the road bends out over the drop */
export function drawDropFace(ctx: DrawContext, seg: RoadSegment, art: SpriteAtlas['sides']): void {
  const ledge = ledges.get(seg);
  const gpu = ctx as Partial<GpuContext>;
  const a = seg.p1;
  const b = seg.p2;
  if (!ledge || !gpu.imageQuad || a.camera.z < 500) return;
  const u = (ledge.index % FACE_REPEAT) / FACE_REPEAT;
  for (const side of [0, 1] as const) {
    if (!Number.isFinite(ledge.near[side]) || !Number.isFinite(ledge.far[side])) continue;
    const dir = side ? 1 : -1;
    // (Most of it's hidden under the road, or off the side of the screen: settle that first)
    const edgeA = a.screen.x + dir * a.screen.w * ledge.near[side];
    const edgeB = b.screen.x + dir * b.screen.w * ledge.far[side];
    if ((a.camera.z > SHOULDER_NEAR && (edgeB - edgeA) * dir < -a.screen.w * 0.02) || (edgeA < 0 && edgeB < 0) || (edgeA > SCREEN_WIDTH && edgeB > SCREEN_WIDTH)) continue;
    const from = side * FACE_OUT.length;
    const farFace = (ledge.next ?? ledge).face;
    const xa = (k: number): number => edgeA + dir * a.screen.w * ledge.face[from + k];
    const xb = (k: number): number => edgeB + dir * b.screen.w * farFace[from + k];
    const ya = (k: number): number => a.screen.y + (FACE_DOWN[k] * a.screen.scale * SCREEN_HEIGHT) / 2;
    const yb = (k: number): number => b.screen.y + (FACE_DOWN[k] * b.screen.scale * SCREEN_HEIGHT) / 2;
    for (let k = 0; k < FACE_V.length; k++) {
      corners[0] = xa(k); corners[1] = ya(k); corners[2] = xb(k); corners[3] = yb(k);
      corners[4] = xb(k + 1); corners[5] = yb(k + 1); corners[6] = xa(k + 1); corners[7] = ya(k + 1);
      // Turned away from you: hidden under the road
      const turn = (corners[2] - corners[0]) * (corners[7] - corners[1]) - (corners[3] - corners[1]) * (corners[6] - corners[0]);
      if (turn * dir <= 0) continue;
      if (Math.max(corners[0], corners[2], corners[4], corners[6]) < 0 || Math.min(corners[0], corners[2], corners[4], corners[6]) > SCREEN_WIDTH) continue;
      if (Math.min(corners[1], corners[3]) > SCREEN_HEIGHT) break;
      uvs[0] = uvs[6] = u;
      uvs[2] = uvs[4] = u + 1 / FACE_REPEAT;
      uvs[1] = uvs[3] = FACE_V[k][0];
      uvs[5] = uvs[7] = FACE_V[k][1];
      gpu.imageQuad(art.drop, corners, uvs, 1, 1, 1);
    }
  }
}

/** Draws the barrier along `seg`, down to the crest that hides it */
export function drawBarrier(ctx: DrawContext, seg: RoadSegment, art: SpriteAtlas['sides'], alpha: number): void {
  const ledge = ledges.get(seg);
  const gpu = ctx as Partial<GpuContext>;
  const a = seg.p1;
  const b = seg.p2;
  if (!ledge || !gpu.imageQuad || a.camera.z < 200) return;
  const tall = (p: typeof a): number => (BARRIER_TALL * p.screen.scale * SCREEN_HEIGHT) / 2;
  const clip = seg.clip;
  if (a.screen.y - tall(a) >= clip && b.screen.y - tall(b) >= clip) return;
  const u = (ledge.index % BARRIER_SPAN) / BARRIER_SPAN;
  for (const side of [0, 1] as const) {
    if (ledge.near[side] >= BARRIER_EDGE) continue;
    const dir = side ? 1 : -1;
    const xa = a.screen.x + dir * a.screen.w * BARRIER;
    const xb = b.screen.x + dir * b.screen.w * BARRIER;
    if (Math.max(xa, xb) < 0 || Math.min(xa, xb) > SCREEN_WIDTH) continue;
    const shown = (y: number, h: number): number => clamp((clip - (y - h)) / h, 0, 1);
    const va = shown(a.screen.y, tall(a));
    const vb = shown(b.screen.y, tall(b));
    corners[0] = xa; corners[1] = Math.min(a.screen.y, clip); corners[2] = xb; corners[3] = Math.min(b.screen.y, clip);
    corners[4] = xb; corners[5] = Math.min(clip, b.screen.y - tall(b)); corners[6] = xa; corners[7] = Math.min(clip, a.screen.y - tall(a));
    uvs[0] = uvs[6] = u;
    uvs[2] = uvs[4] = u + 1 / BARRIER_SPAN;
    uvs[1] = va; uvs[3] = vb; uvs[5] = uvs[7] = 0;
    ctx.globalAlpha = alpha;
    gpu.imageQuad(art.armco, corners, uvs, 1, 1, 1);
  }
  ctx.globalAlpha = 1;
}
