import type { RoadSegment, Route, SegmentPoint } from '../types';
import { DRAW_DISTANCE, MAX_SCREEN_WIDTH, SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';
import type { DrawContext, GpuContext } from './pixiContext';
import { clamp, lerp } from './projection';

// One authored stretch on the handmade road. Outside the draw range of both forks.
const START = 562, END = 830;
const stations = [-12, -5.4, -3.2, -2.05, -1.35, 1.35, 1.7, 2.2, 2.8, 2.87, 12];
type Patch = { near: number[]; far: number[]; colours: string[] };
const patches = new WeakMap<RoadSegment, Patch>();
const courses = new WeakSet<Route>();
const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

function mix(a: string, b: string, t: number): string {
  let result = '#';
  for (const i of [1, 3, 5]) {
    result += Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0');
  }
  return result;
}

export function installCoastPrototype(route: Route): void {
  const road = route.segments;
  if (route.id !== 'coast' || road.length <= END || road.slice(START, END + 1).some(s => s.zoneName !== 'COAST HIGHWAY' || s.fork || s.waterSide !== 1)) return;
  const sections: number[][] = [];
  const fade = (i: number) => smooth((i - START) / 44) * smooth((END - i) / 44);
  const seaLevel = Math.min(...road.slice(START, END + 1).map(s => s.p1.world.y)) - 660;
  for (let i = START; i <= END; i++) {
    const u = (i - START) / (END - START);
    const ridge = 790 + 340 * Math.sin(2 * Math.PI * u) + 170 * Math.sin(4 * Math.PI * u);
    const sea = seaLevel - road[i].p1.world.y;
    sections.push([ridge * .36, ridge * .36, ridge, ridge * .44, 0, 0, sea * .08, sea * .63, sea, sea, sea].map(h => h * fade(i)));
  }
  for (let i = START; i < END; i++) {
    const s = road[i], grass = s.isLight ? s.grassLight : s.grassDark;
    // The generic deep-scenery pass also scatters land plants on the water side.
    // Leave the open water to the boats and rocks in this stretch.
    s.sprites = s.sprites.filter(p => p.offset < s.waterEdge || p.kind === 'seaRock' || p.kind === 'sailboat');
    const water = s.isLight ? '#1bc9f2' : '#12a4d6', foam = s.isLight ? '#f7feff' : '#c4f5ff';
    const material = ['#577c55', '#63894f', '#789850', '#94a95d', grass, '#989b62', '#ad916f', '#c5a586', foam, water];
    const colours = material.map((c, k) => mix(k < 8 ? grass : k === 8 ? foam : water, c, fade(i + .5)));
    patches.set(s, { near: sections[i - START], far: sections[i - START + 1], colours });
  }
  courses.add(route);
}

export const coastInView = (route: Route, base: number): boolean => courses.has(route) && base < END && base + DRAW_DISTANCE > START;

function heightAt(heights: number[], offset: number): number {
  for (let j = 1; j < stations.length; j++) {
    if (offset <= stations[j]) return lerp(heights[j - 1], heights[j], clamp((offset - stations[j - 1]) / (stations[j] - stations[j - 1]), 0, 1));
  }
  return heights[heights.length - 1];
}
const screenY = (p: SegmentPoint, height: number) => p.screen.y - height * p.screen.scale * SCREEN_HEIGHT / 2;
export function coastPropY(seg: RoadSegment, offset: number): number {
  const patch = patches.get(seg);
  return patch ? screenY(seg.p1, heightAt(patch.near, offset)) : seg.p1.screen.y;
}

/** Paint projected strips far-to-near. The outer plateaus extend to the viewport edges. */
export function drawCoastGround(ctx: DrawContext, seg: RoadSegment): boolean {
  const patch = patches.get(seg);
  if (!patch) return false;
  const a = seg.p1, b = seg.p2;
  const x = (p: SegmentPoint, j: number) => {
    const px = p.screen.x + p.screen.w * stations[j];
    return j === 0 ? Math.min(-1, px) : j === stations.length - 1 ? Math.max(SCREEN_WIDTH + 1, px) : px;
  };
  for (const j of stripOrder) {
    const ax = x(a, j), ar = x(a, j + 1), bx = x(b, j), br = x(b, j + 1);
    if (Math.max(ar, br) <= 0 || Math.min(ax, bx) >= SCREEN_WIDTH) continue;
    const ay = screenY(a, patch.near[j]), ary = screenY(a, patch.near[j + 1]);
    const by = screenY(b, patch.far[j]), bry = screenY(b, patch.far[j + 1]);
    if (Math.min(ay, ary, by, bry) >= SCREEN_HEIGHT || Math.max(ay, ary, by, bry) < 0) continue;
    ctx.fillStyle = patch.colours[j];
    const gpu = ctx as Partial<GpuContext>;
    if (gpu.fillQuad) gpu.fillQuad(ax, ay, ar, ary, br, bry, bx, by);
    else { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ar, ary); ctx.lineTo(br, bry); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill(); }
  }
  return true;
}
const stripOrder = [0, 1, 2, 3, 9, 8, 7, 6, 5, 4];

// The ordinary crest clip is one horizontal line. Here it varies across the road:
// a pine can disappear behind the bank while a boat remains visible out to sea.
const CELL = 8, COLS = Math.ceil(MAX_SCREEN_WIDTH / CELL) + 1;
const horizons = new Float32Array(DRAW_DISTANCE * COLS);
export function recordCoastHorizon(seg: RoadSegment, n: number): void {
  const patch = patches.get(seg), row = n * COLS;
  for (let c = 0; c < COLS; c++) {
    const prev = n ? horizons[row - COLS + c] : SCREEN_HEIGHT;
    const offset = (c * CELL - seg.p1.screen.x) / seg.p1.screen.w;
    const y = seg.p1.camera.z <= 1 ? SCREEN_HEIGHT : patch ? screenY(seg.p1, heightAt(patch.near, offset)) : seg.p1.screen.y;
    horizons[row + c] = Math.min(prev, y);
  }
}
export function coastClip(n: number, x: number): number {
  const c = clamp(x / CELL, 0, COLS - 1), col = Math.floor(c), row = n * COLS;
  return lerp(horizons[row + col], horizons[row + Math.min(COLS - 1, col + 1)], c - col);
}

/** Crop to the crest under each pixel column. Adjacent columns with the same cut
 * share a draw, so an unobstructed canopy still costs just one sprite quad. */
export function drawCoastSprite(ctx: DrawContext, image: HTMLCanvasElement, row: number, x: number, y: number, w: number, h: number): void {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  let start = Math.max(0, x);
  const end = Math.min(SCREEN_WIDTH, x + w);
  const visible = (col: number) => clamp(Math.round(coastClip(row, col + 0.5)) - y, 0, h);
  let cut = visible(start);
  for (let col = start + 1; col <= end; col++) {
    const next = col === end ? -1 : visible(col);
    if (cut === next) continue;
    if (cut > 0) ctx.drawImage(image, (start - x) * image.width / w, 0, (col - start) * image.width / w,
      cut * image.height / h, start, y, col - start, cut);
    start = col; cut = next;
  }
}
