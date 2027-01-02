import type { RoadSegment, Route, SegmentPoint, SpriteAtlas } from '../types';
import { SCREEN_HEIGHT, SCREEN_WIDTH, SEGMENT_LENGTH } from './constants';
import type { DrawContext, GpuContext } from './pixiContext';
import { clamp, lerp } from './projection';
import { wave } from './sideTerrain';
import { BARRIER_LIMIT, barrierAt, drawBarrier, valleySide } from './valley';

/**
 * Waterfall tunnels: once a stage, a cliff road (see valley.ts) goes through a spur of the rock
 * with a waterfall pouring over each mouth. It's built on the longest straight climb near the
 * middle of the stage, so you see it coming. Driving through the water throws it over the windscreen.
 */
/** How long they are, how far into the straight they start, and how long that straight must be (segments) */
const LENGTH = 150;
const LEAD = 75;
const STRAIGHT = 275;
/** Nothing stands this close to either mouth (segments) */
const CLEAR = 24;
/** The opening: points across (road half-widths) and up (world units) from one foot of the arch to the other */
const ARCH = [[-1.5, 0], [-1.5, 2300], [-0.98, 3600], [0, 4150], [0.98, 3600], [1.5, 2300], [1.5, 0]] as const;
/** The lining's picture runs round the arch between these (shares of its height, clear of its ragged top and foot) */
const ROUND = [0.88, 0.73, 0.61, 0.54, 0.47, 0.37, 0.27] as const;
/** Lamps hang from the roof every LAMP segments */
const LAMP = 18;
/** Nearer than this (world units) the lining is drawn a segment at a time, further off in lengths of SPAN */
const FINE = 7000;
const SPAN = 5;
/** The rock face round the mouth: how high it stands, how far it reaches towards the wall, and its broken edge over the drop [up, across] */
const FACE_TALL = 13500;
const FACE_IN = -7;
const FACE_EDGE = [[-16000, 4.9], [-7000, 4.5], [-2500, 3.9], [0, 4.1], [700, 3.72], [1900, 3.95], [3000, 3.45], [4600, 3.6], [6200, 3.1], [8000, 3.3], [9400, 2.75], [11500, 2.6], [13500, 1.9]] as const;
/** The spur's outer side, over the drop */
const FLANK = 3.6;

interface Tunnel {
  from: number;
  to: number;
  /** The side the valley is on */
  drop: -1 | 1;
}
interface Place {
  tunnel: Tunnel;
  /** Segments in from the near mouth */
  at: number;
  road: RoadSegment[];
}
const places = new WeakMap<RoadSegment, Place>();
const tunnels = new WeakMap<Route, Tunnel[]>();
/** How near to the middle the walls keep the car (road half-widths), by segment: closing in over the last stretch before the mouth */
const limits = new WeakMap<RoadSegment, number>();
const OPEN_LIMIT = 2;
/** How far the car's middle can go to this side (-1 left, 1 right) before it meets a barrier or a tunnel's wall: Infinity if there's neither */
export const railLimit = (seg: RoadSegment, side: number): number => (barrierAt(seg, side) ? BARRIER_LIMIT : limits.get(seg) ?? Infinity);

export function installTunnels(route: Route, stages: readonly (readonly [from: number, to: number])[]): void {
  const road = route.segments;
  const built: Tunnel[] = [];
  for (const [start, end] of stages) {
    let best: number | null = null;
    let bestScore = Infinity;
    for (let i = start; i < end; i++) {
      if (Math.abs(road[i].curve) >= 0.35) continue;
      let last = i;
      while (last < end && Math.abs(road[last].curve) < 0.35) last++;
      const climbs = road[last].p1.world.y - road[i].p1.world.y > 2000;
      const score = Math.abs((i + last) / 2 - (start + end) / 2) / (end - start) + (climbs ? 0 : 0.25);
      if (last - i >= STRAIGHT && valleySide(road[i + LEAD]) !== 0 && score < bestScore) {
        best = i + LEAD;
        bestScore = score;
      }
      i = last;
    }
    if (best === null) continue;
    const drop = valleySide(road[best]);
    if (!drop) continue;
    const tunnel: Tunnel = { from: best, to: best + LENGTH, drop };
    built.push(tunnel);
    for (let i = best - CLEAR; i <= tunnel.to + CLEAR; i++) {
      road[i].sprites = road[i].sprites.filter((p) => p.offset === 0);
      if (i <= tunnel.to) limits.set(road[i], lerp(BARRIER_LIMIT, OPEN_LIMIT, clamp((best - i) / CLEAR, 0, 1)));
      if (i >= best && i <= tunnel.to) places.set(road[i], { tunnel, at: i - best, road });
    }
  }
  if (built.length) tunnels.set(route, built);
}

/** Does going from one distance along the road to another (world units) take you through a waterfall? */
export function throughFalls(route: Route, before: number, after: number): boolean {
  if (after <= before || after - before > 20 * SEGMENT_LENGTH) return false;
  return (tunnels.get(route) ?? []).some((t) => [t.from, t.to].some((i) => before + MEETS < i * SEGMENT_LENGTH && after + MEETS >= i * SEGMENT_LENGTH));
}

const corners = [0, 0, 0, 0, 0, 0, 0, 0];
const uvs = [0, 0, 0, 0, 0, 0, 0, 0];
const light = [0, 0, 0];
const xOf = (p: SegmentPoint, across: number): number => p.screen.x + p.screen.w * across;
const yOf = (p: SegmentPoint, up: number, clip: number): number => Math.min(clip, p.screen.y - (up * p.screen.scale * SCREEN_HEIGHT) / 2);
const offScreen = (): boolean =>
  Math.max(corners[0], corners[2], corners[4], corners[6]) < 0 || Math.min(corners[0], corners[2], corners[4], corners[6]) > SCREEN_WIDTH ||
  Math.max(corners[1], corners[3], corners[5], corners[7]) < 0;

/** Daylight from each end, and the lamps' amber in between */
function lightAt(at: number, beat: number): void {
  const day = Math.exp(-at / 13) + Math.exp(-(LENGTH - at) / 13);
  const lamp = Math.pow(Math.max(0, 1 - Math.abs((at % LAMP) - LAMP / 2) / 8), 1.5) * (0.62 + 0.35 * beat);
  light[0] = Math.min(1, 0.15 + 0.8 * day + lamp);
  light[1] = Math.min(1, 0.15 + 0.8 * day + 0.62 * lamp);
  light[2] = Math.min(1, 0.2 + 0.8 * day + 0.28 * lamp);
}

/**
 * Draws the piece of tunnel at `seg`, if there is one: called far to near with the scenery. `beat`
 * (0..1) pulses the lamps.
 */
export function drawTunnel(ctx: DrawContext, seg: RoadSegment, art: SpriteAtlas['sides'], time: number, beat: number): void {
  const place = places.get(seg);
  const gpu = ctx as Partial<GpuContext>;
  if (!place || !gpu.imageQuad || !gpu.fillQuad || !gpu.fillRGBA) return;
  const { tunnel, at, road } = place;
  ctx.globalAlpha = 1;
  if (at === LENGTH) drawCurtain(ctx, seg, art, time, false);
  else {
    const head = at - (at % SPAN);
    const fine = road[tunnel.from + head].p1.camera.z < FINE;
    if (fine || at === head) drawLining(ctx, gpu as GpuContext, road, tunnel, at, Math.min(LENGTH, at + (fine ? 1 : SPAN)), art, beat);
  }
  if (at === 0) {
    drawFace(gpu as GpuContext, seg, art, tunnel.drop, true);
    // Dark under the lip
    gpu.fillRGBA(8, 10, 22, 0.55);
    for (let k = 0; k + 1 < ARCH.length; k++) {
      const [x0, y0] = ARCH[k];
      const [x1, y1] = ARCH[k + 1];
      const p = seg.p1;
      gpu.fillQuad(xOf(p, x0), yOf(p, y0, seg.clip), xOf(p, x1), yOf(p, y1, seg.clip), xOf(p, x1 * 1.07), yOf(p, y1 * 1.06, seg.clip), xOf(p, x0 * 1.07), yOf(p, y0 * 1.06, seg.clip));
    }
    drawCurtain(ctx, seg, art, time, true);
  }
}

function drawLining(ctx: DrawContext, gpu: GpuContext, road: RoadSegment[], tunnel: Tunnel, k0: number, k1: number, art: SpriteAtlas['sides'], beat: number): void {
  const sa = road[tunnel.from + k0];
  const sb = road[tunnel.from + k1];
  const a = sa.p1;
  const b = sb.p1;
  // (Left over from another frame if they aren't the right distance apart)
  if (a.camera.z < 200 || Math.abs(b.camera.z - a.camera.z - (k1 - k0) * SEGMENT_LENGTH) > 1) return;
  // The spur's outside, where the road is seen from the side
  for (const dir of [-1, 1]) {
    const out = dir === tunnel.drop ? FLANK : 2.6;
    corners[0] = xOf(a, dir * out); corners[2] = xOf(b, dir * out);
    if ((corners[2] - corners[0]) * dir <= 0) continue;
    const tall = (k: number): number => 8500 + 3000 * wave((tunnel.from + k) / 9, 77);
    corners[4] = corners[2]; corners[6] = corners[0];
    corners[1] = yOf(a, 0, sa.clip); corners[3] = yOf(b, 0, sb.clip); corners[5] = yOf(b, tall(k1), sb.clip); corners[7] = yOf(a, tall(k0), sa.clip);
    uvs[0] = uvs[6] = k0 / LENGTH; uvs[2] = uvs[4] = k1 / LENGTH; uvs[1] = uvs[3] = 0.92; uvs[5] = uvs[7] = 0.28;
    if (!offScreen()) gpu.imageQuad(art.crag, corners, uvs, 0.8, 0.8, 0.86);
  }
  lightAt((k0 + k1) / 2, beat);
  const [r, g, bl] = light;
  // The road, in shadow between pools of lamplight
  const quad = (half: number): void => gpu.fillQuad(xOf(a, -half), yOf(a, 0, sa.clip), xOf(b, -half), yOf(b, 0, sb.clip), xOf(b, half), yOf(b, 0, sb.clip), xOf(a, half), yOf(a, 0, sa.clip));
  gpu.fillRGBA(7, 7, 20, 0.66 * (1 - g));
  quad(1.5);
  for (let k = 0; k + 1 < ARCH.length; k++) {
    const [x0, y0] = ARCH[k];
    const [x1, y1] = ARCH[k + 1];
    corners[0] = xOf(a, x0); corners[1] = yOf(a, y0, sa.clip); corners[2] = xOf(b, x0); corners[3] = yOf(b, y0, sb.clip);
    corners[4] = xOf(b, x1); corners[5] = yOf(b, y1, sb.clip); corners[6] = xOf(a, x1); corners[7] = yOf(a, y1, sa.clip);
    if (offScreen()) continue;
    uvs[0] = uvs[6] = (k0 % 75) / 75; uvs[2] = uvs[4] = (k0 % 75 + k1 - k0) / 75;
    uvs[1] = uvs[3] = ROUND[k]; uvs[5] = uvs[7] = ROUND[k + 1];
    // (The roof's a little darker than the walls)
    const shade = k === 2 || k === 3 ? 0.8 : 1;
    gpu.imageQuad(art.crag, corners, uvs, r * shade, g * shade, bl * shade);
  }
  // The barrier stands in front of the wall just painted
  for (let k = k1 - 1; k >= k0; k--) drawBarrier(ctx, road[tunnel.from + k], art, 1);
  // A lamp: a bright bar across the roof, with a glow round it
  const lamp = Math.floor(k0 / LAMP) * LAMP + LAMP / 2;
  if (lamp >= k0 && lamp < k1) {
    const x = a.screen.x;
    const y = yOf(a, 3850, sa.clip);
    const w = a.screen.w;
    if (w < 3) return;
    ctx.globalCompositeOperation = 'lighter';
    gpu.fillRGBA(255, 150, 60, 0.16 + 0.12 * beat);
    gpu.fillQuad(x - w * 0.42, y + w * 0.1, x - w * 0.3, y - w * 0.05, x + w * 0.3, y - w * 0.05, x + w * 0.42, y + w * 0.1);
    gpu.fillRGBA(255, 214, 140, 0.95);
    gpu.fillQuad(x - w * 0.24, y + w * 0.022, x - w * 0.24, y - w * 0.014, x + w * 0.24, y - w * 0.014, x + w * 0.24, y + w * 0.022);
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** The rock face round the near mouth, above the road; or (`above` false) below it, over the drop */
function drawFace(gpu: GpuContext, seg: RoadSegment, art: SpriteAtlas['sides'], drop: number, above: boolean): void {
  const p = seg.p1;
  const clip = above ? seg.clip : SCREEN_HEIGHT * 4;
  const picture = above ? art.crag : art.drop;
  // (One flat picture over the whole face, so its pieces join up)
  const patch = (x0: number, x1: number, l0: number, l1: number, h0: number, h1: number): void => {
    // Bottom edge from x0 to x1, top edge from l0 to l1
    const u = (x: number): number => clamp((x + 7.2) / 12.4, 0, 1);
    const v = (h: number): number => (above ? 0.94 - (0.94 * h) / FACE_TALL : (-h / 16000) * 0.62);
    corners[0] = xOf(p, x0 * drop); corners[1] = yOf(p, h0, clip); corners[2] = xOf(p, l0 * drop); corners[3] = yOf(p, h1, clip);
    corners[4] = xOf(p, l1 * drop); corners[5] = corners[3]; corners[6] = xOf(p, x1 * drop); corners[7] = corners[1];
    if (offScreen() || corners[1] <= corners[3]) return;
    uvs[0] = u(x0); uvs[2] = u(l0); uvs[4] = u(l1); uvs[6] = u(x1);
    uvs[1] = uvs[7] = v(h0); uvs[3] = uvs[5] = v(h1);
    gpu.imageQuad(picture, corners, uvs, 0.94, 0.94, 0.98);
  };
  for (let k = 0; k + 1 < FACE_EDGE.length; k++) {
    const [h0, e0] = FACE_EDGE[k];
    const [h1, e1] = FACE_EDGE[k + 1];
    if (h0 >= 0 === above) patch(1.5, e0, 1.5, e1, h0, h1);
  }
  if (!above) return;
  patch(FACE_IN, -1.5, FACE_IN, -1.5, 0, FACE_TALL);
  for (let k = 1; k + 2 < ARCH.length; k++) {
    // Over the arch, whose top slopes: a flat-bottomed piece won't do
    const [x0, y0] = ARCH[k];
    const [x1, y1] = ARCH[k + 1];
    corners[0] = xOf(p, x0 * drop); corners[1] = yOf(p, y0, clip); corners[2] = corners[0]; corners[3] = yOf(p, FACE_TALL, clip);
    corners[4] = xOf(p, x1 * drop); corners[5] = corners[3]; corners[6] = corners[4]; corners[7] = yOf(p, y1, clip);
    uvs[0] = uvs[2] = (x0 + 7.2) / 12.4; uvs[4] = uvs[6] = (x1 + 7.2) / 12.4;
    uvs[1] = 0.94 - (0.94 * y0) / FACE_TALL; uvs[7] = 0.94 - (0.94 * y1) / FACE_TALL; uvs[3] = uvs[5] = 0;
    if (!offScreen()) gpu.imageQuad(picture, corners, uvs, 0.94, 0.94, 0.98);
  }
}

/** The part of the spur below the road, over the drop: drawn before the road, which hides most of it */
export function drawTunnelFoot(ctx: DrawContext, seg: RoadSegment, art: SpriteAtlas['sides']): void {
  const place = places.get(seg);
  const gpu = ctx as Partial<GpuContext>;
  if (!place || !gpu.imageQuad || seg.p1.camera.z < 500) return;
  const { tunnel, at, road } = place;
  if (at % SPAN === 0 && at < LENGTH) {
    const a = seg.p1;
    const b = road[tunnel.from + Math.min(LENGTH, at + SPAN)].p1;
    corners[0] = xOf(a, tunnel.drop * 4.7); corners[2] = xOf(b, tunnel.drop * 4.7); corners[4] = xOf(b, tunnel.drop * FLANK); corners[6] = xOf(a, tunnel.drop * FLANK);
    if ((corners[2] - corners[0]) * tunnel.drop > 0 && Math.abs(b.camera.z - a.camera.z - SPAN * SEGMENT_LENGTH) < 1) {
      corners[1] = yOf(a, -16000, Infinity); corners[3] = yOf(b, -16000, Infinity); corners[5] = yOf(b, 0, Infinity); corners[7] = yOf(a, 0, Infinity);
      uvs[0] = uvs[6] = at / LENGTH; uvs[2] = uvs[4] = (at + SPAN) / LENGTH; uvs[1] = uvs[3] = 0.62; uvs[5] = uvs[7] = 0.03;
      if (!offScreen()) gpu.imageQuad(art.drop, corners, uvs, 0.8, 0.8, 0.86);
    }
  }
  if (at === 0) drawFace(gpu as GpuContext, seg, art, tunnel.drop, false);
}

/** How fast the water falls (lengths of its pattern a second) and how tall one length is (world units) */
const FALL = 1.9;
const SHEET = 4600;
/**
 * A mouth's waterfall: a sheet over the opening with spray at its foot and, `outside`, the fall
 * down the rock above it
 */
export function drawCurtain(ctx: DrawContext, seg: RoadSegment, art: SpriteAtlas['sides'], time: number, outside: boolean): void {
  const p = seg.p1;
  const gpu = ctx as Partial<GpuContext>;
  const w = p.screen.w;
  if (!gpu.imageQuad || w < 2) return;
  const s = 0.5 - ((time * FALL) % 1) * 0.5;
  const near = 0.4 + 0.6 * clamp((p.camera.z - MEETS) / (FADES - MEETS), 0, 1);
  const sheet = (half0: number, half1: number, h0: number, h1: number, alpha: number): void => {
    corners[0] = xOf(p, -half0); corners[1] = yOf(p, h0, seg.clip); corners[2] = xOf(p, -half1); corners[3] = yOf(p, h1, seg.clip);
    corners[4] = xOf(p, half1); corners[5] = corners[3]; corners[6] = xOf(p, half0); corners[7] = corners[1];
    if (corners[1] <= corners[3] || offScreen()) return;
    const cut = (h1 - h0) / SHEET;
    uvs[0] = uvs[2] = 0.02; uvs[4] = uvs[6] = 0.98;
    uvs[3] = uvs[5] = s; uvs[1] = uvs[7] = s + 0.5 * Math.min(1, cut);
    ctx.globalAlpha = alpha * near;
    gpu.imageQuad!(art.falls, corners, uvs, 1, 1, 1);
  };
  if (outside) {
    sheet(0.95, 0.62, 2 * SHEET, 12200, 0.95);
    sheet(1.3, 0.95, SHEET, 2 * SHEET, 0.95);
  }
  sheet(1.46, 1.3, 0, SHEET, 0.6);
  // Spray boiling up off the road
  for (let k = 0; k < 9; k++) {
    const t = (time * (0.9 + 0.13 * k) + k * 0.37) % 1;
    const size = w * (0.5 + 0.75 * t);
    const x = xOf(p, -1.45 + (2.9 * k) / 8) + w * 0.12 * Math.sin(time * 2 + k * 2.1);
    const y = Math.min(seg.clip, p.screen.y) - size * (0.3 + 0.35 * t);
    ctx.globalAlpha = 0.6 * (1 - t) * near;
    ctx.drawImage(art.spray, x - size / 2, y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
}
/** The tunnel between the car and the camera: the wall beside you */
export function drawNearTunnel(ctx: DrawContext, seg: RoadSegment, art: SpriteAtlas['sides'], beat: number): void {
  const place = places.get(seg);
  const gpu = ctx as Partial<GpuContext>;
  if (!place || !gpu.imageQuad || !gpu.fillQuad || !gpu.fillRGBA) return;
  const { tunnel, at, road } = place;
  if (at < LENGTH) drawLining(ctx, gpu as GpuContext, road, tunnel, at, at + 1, art, beat);
}

// ---------------------------------------------------------------------------- the windscreen

interface Drop {
  x: number;
  y: number;
  size: number;
  kind: number;
  age: number;
  life: number;
  /** When it lets go of the glass and streams away (seconds) */
  hold: number;
  vx: number;
  vy: number;
}
const DROPS = 64;
/** How long the sheet of water takes to clear, and the time under water: all of it, then easing out by the end (seconds) */
const WASH = 0.13;
const UNDER = [0.07, 0.46] as const;
/** The water's this far ahead of the camera (world units) when the car meets it, and has thinned in front of you by then */
const MEETS = 840;
const FADES = 3200;
const drops: Drop[] = [];
let washed = Infinity;
let lastTime = 0;
let lastPosition = 0;

/** Going through a fall: a flash of falling water, a moment under it, then drops on the windscreen that run off in the wind */
export function drawWindscreen(ctx: DrawContext, route: Route, position: number, speed: number, time: number, art: SpriteAtlas['sides']): void {
  const dt = clamp(time - lastTime, 0, 0.1);
  lastTime = time;
  if (throughFalls(route, lastPosition, position)) {
    washed = 0;
    for (let i = 0; i < DROPS; i++) {
      const big = Math.random() ** 2.2;
      drops.push({
        x: Math.random() * SCREEN_WIDTH, y: Math.random() * SCREEN_HEIGHT, size: 9 + 46 * big, kind: Math.floor(Math.random() * 4),
        age: -0.14 - Math.random() * 0.3, life: 1 + Math.random() * 1.7, hold: 0.25 + Math.random() * 0.9, vx: 0, vy: 0,
      });
    }
  }
  // (Anywhere else you suddenly are is a restart, and the glass is dry)
  else if (Math.abs(position - lastPosition) > 20 * SEGMENT_LENGTH) {
    drops.length = 0;
    washed = Infinity;
  }
  lastPosition = position;
  const gpu = ctx as Partial<GpuContext>;
  if (!gpu.imageQuad) return;
  if (washed < WASH) {
    const t = washed / WASH;
    const s = 0.5 * ((washed * 3.4) % 1);
    corners[0] = 0; corners[1] = SCREEN_HEIGHT; corners[2] = 0; corners[3] = 0;
    corners[4] = SCREEN_WIDTH; corners[5] = 0; corners[6] = SCREEN_WIDTH; corners[7] = SCREEN_HEIGHT;
    uvs[0] = uvs[2] = 0.06; uvs[4] = uvs[6] = 0.94; uvs[3] = uvs[5] = 0.5 - s; uvs[1] = uvs[7] = 1 - s;
    ctx.globalAlpha = 0.5 * (1 - t);
    gpu.imageQuad(art.falls, corners, uvs, 1, 1, 1);
  }
  if (washed < UNDER[1]) {
    const out = clamp((UNDER[1] - washed) / (UNDER[1] - UNDER[0]), 0, 1);
    gpu.setUnderwater?.(out * out * (3 - 2 * out), washed);
  }
  washed += dt;
  const wind = clamp(speed / 30000, 0, 1.3);
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    if (d.age < 0) continue;
    if (d.age > d.life || d.x < -60 || d.x > SCREEN_WIDTH + 60 || d.y < -60 || d.y > SCREEN_HEIGHT + 60) {
      drops.splice(i, 1);
      continue;
    }
    if (d.age > d.hold) {
      // The wind drives them outwards from the middle of the glass, and up
      const pull = (260 + d.size * 9) * wind * dt;
      d.vx += ((d.x - SCREEN_WIDTH / 2) / (SCREEN_WIDTH / 2)) * pull * 2.6;
      d.vy += ((d.y - SCREEN_HEIGHT * 0.62) / (SCREEN_HEIGHT / 2)) * pull * 1.7 + 90 * dt * (1 - wind);
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    const pop = d.age < 0.07 ? 1.5 - d.age * 7 : 1;
    const fade = clamp((d.life - d.age) / 0.35, 0, 1);
    // Running, they stretch out behind themselves and thin
    const run = Math.hypot(d.vx, d.vy);
    const long = 1 + Math.min(1.9, run / 190);
    const wide = (d.size * pop) / Math.sqrt(long);
    const tall = d.size * pop * long;
    const c = run > 1 ? -d.vy / run : 1;
    const n = run > 1 ? d.vx / run : 0;
    const put = (k: number, across: number, along: number): void => {
      corners[k] = d.x + (across * wide * c + along * tall * n) / 2;
      corners[k + 1] = d.y + (across * wide * n - along * tall * c) / 2;
    };
    put(0, -1, -1); put(2, -1, 1); put(4, 1, 1); put(6, 1, -1);
    uvs[0] = uvs[2] = d.kind / 4 + 0.002; uvs[4] = uvs[6] = (d.kind + 1) / 4 - 0.002;
    uvs[1] = uvs[7] = 1; uvs[3] = uvs[5] = 0;
    ctx.globalAlpha = fade * 0.92;
    gpu.imageQuad(art.drops, corners, uvs, 1, 1, 1);
  }
  ctx.globalAlpha = 1;
}
