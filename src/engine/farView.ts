import type { RoadSegment, SpriteAtlas } from '../types';
import { ROAD_HALF_WIDTH, SCREEN_WIDTH } from './constants';
import type { DrawContext, GpuContext } from './pixiContext';
import { clamp, lerp } from './projection';
import { drawFarWater, shoreAt } from './sea';
import { farLandOf, wave } from './sideTerrain';

/**
 * What lies between the end of the drawn road and the horizon, when a hill lets you see that
 * far: the shoreline carries on to the road's vanishing point, with open water on one side and,
 * on the other, ridges one behind another that run down into it as headlands.
 *
 * Rows are measured by `s`: 0 at the horizon, 1 at the end of the road. Things there are `s`
 * times the size they are at the end of the road, and 1/s times as far away.
 */
interface Ridge {
  /** Where it stands, and how high it is (share of the gap, up to `max` pixels) */
  s: number;
  rise: number;
  max: number;
  /** Pixels per texel: the picture is never squashed or stretched */
  size: number;
}
const RIDGES: readonly Ridge[] = [
  { s: 0.07, rise: 0.26, max: 24, size: 0.24 },
  { s: 0.34, rise: 0.42, max: 40, size: 0.32 },
  { s: 0.74, rise: 0.5, max: 54, size: 0.42 },
];
/** Each ridge is drawn in columns, this many to one width of the picture */
const COLUMNS = 8;
/** How far back from the water a headland starts to drop, in times its own height */
const SLOPE = 3.6;

/** How far the vanishing point is to the side of the road's end, eased so it doesn't twitch from segment to segment */
let lean = 0;
const corners = [0, 0, 0, 0, 0, 0, 0, 0];
const uvs = [0, 0, 0, 0, 0, 0, 0, 0];

/** `hazeAt` sets the distance haze for what's drawn next */
export function drawFarView(ctx: DrawContext, end: RoadSegment, horizon: number, art: SpriteAtlas['sides'], hazeAt: (z: number) => void): void {
  const gpu = ctx as Partial<GpuContext>;
  const top = Math.floor(horizon);
  const bottom = Math.floor(end.p2.screen.y);
  // The way the road is heading where it ends, carried on to the horizon
  const { x, w } = end.p2.screen;
  const z = end.p2.camera.z;
  const heading = (end.p2.camera.x - end.p1.camera.x) / Math.max(1, z - end.p1.camera.z);
  const vanishing = SCREEN_WIDTH / 2 + (heading * w * z) / ROAD_HALF_WIDTH;
  lean += (clamp(vanishing - x, -700, 700) - lean) * 0.2;
  const gap = bottom - top;
  if (gap < 2 || !gpu.imageQuad || !gpu.fillQuad) return;

  const side = end.waterSide;
  const edge = shoreAt(end);
  const shoreX = (s: number): number => x + lean * (1 - s) + side * w * edge * s;
  if (side) drawFarWater(ctx, side, top, bottom, shoreX, w, z, hazeAt);

  const land = farLandOf(end);
  if (!land) return;
  const picture = art[land.art];
  const [red, green, blue] = land.tint ?? [1, 1, 1];
  // Worked out as if the water were on the right, and mirrored if it isn't
  const flip = (at: number): number => (side < 0 ? SCREEN_WIDTH - at : at);
  RIDGES.forEach((ridge, k) => {
    const wide = (picture.width * ridge.size) / COLUMNS;
    const tall = picture.height * ridge.size;
    const base = top + gap * ridge.s;
    const nextS = RIDGES[k + 1]?.s ?? 1;
    const foot = k + 1 < RIDGES.length ? top + gap * nextS : bottom;
    const height = Math.min(ridge.max, gap * ridge.rise);
    // It slides with the shoreline (or the road), as it's part of the same country
    const anchor = side ? flip(shoreX(ridge.s)) : x + lean * (1 - ridge.s);
    const shore = side ? anchor : Infinity;
    const shoreFoot = side ? flip(shoreX(nextS)) : Infinity;
    const last = Math.min(SCREEN_WIDTH, Math.max(shore, shoreFoot));
    // Skyline and lower edge: past the headland's tip, both follow the shoreline
    const skyline = (at: number): number => {
      if (at > shore) return lerp(base, foot, clamp((at - shore) / Math.max(1, shoreFoot - shore), 0, 1));
      const t = clamp((shore - at) / (height * SLOPE), 0, 1);
      const hills = 0.55 + 0.45 * wave((at - anchor) / (height * 2.4 + 20) + 500, 61 + k);
      return base - height * hills * Math.sin((t * Math.PI) / 2);
    };
    const under = (at: number): number =>
      at > shoreFoot ? lerp(foot, base, clamp((at - shoreFoot) / Math.max(1, shore - shoreFoot), 0, 1)) : foot;
    hazeAt(z / lerp(ridge.s, nextS, 0.5));
    for (let n = Math.floor(-anchor / wide); ; n++) {
      const left = anchor + n * wide;
      if (left >= last) break;
      const right = Math.min(last, left + wide);
      const u0 = (((n % COLUMNS) + COLUMNS) % COLUMNS) / COLUMNS;
      const u1 = u0 + (right - left) / wide / COLUMNS;
      const tl = skyline(left);
      const tr = skyline(right);
      const bl = Math.max(tl, under(left));
      const br = Math.max(tr, under(right));
      corners[0] = flip(left); corners[1] = bl; corners[2] = flip(right); corners[3] = br;
      corners[4] = flip(right); corners[5] = tr; corners[6] = flip(left); corners[7] = tl;
      uvs[0] = u0; uvs[1] = Math.min(0.94, (bl - tl) / tall); uvs[2] = u1; uvs[3] = Math.min(0.94, (br - tr) / tall);
      uvs[4] = u1; uvs[5] = 0; uvs[6] = u0; uvs[7] = 0;
      gpu.imageQuad!(picture, corners, uvs, 0.94 * red, 0.95 * green, 0.97 * blue);
    }
  });
}
