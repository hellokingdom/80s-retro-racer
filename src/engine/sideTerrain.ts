import type { RoadSegment, Route, SegmentPoint, SideArt, SpriteAtlas } from '../types';
import { SCREEN_HEIGHT, SCREEN_WIDTH, SEGMENT_LENGTH } from './constants';
import type { DrawContext, GpuContext } from './pixiContext';
import { clamp, lerp } from './projection';

/**
 * The land beside the road: fells, dunes, canyon walls, forests and city streets that rise from
 * the verge and run along with it, so they loom over you and drift by slowly, where a picture of
 * a hill would rush past like a house.
 *
 * Every STEP segments each side of the road has a cross-section: ROWS points climbing from the
 * foot of the land to its skyline. Neighbouring sections are joined by quads wearing one seamless
 * texture (assets/sides), whose top and bottom edges are ragged. Which land goes where is in LAND.
 */
const STEP = 4;
const ROWS = 6;
/** The cross-sections: how far across and up each point is (shares of the land's width and height) */
const SHAPES = {
  /** Steepest half-way up, rounded on top */
  hill: { across: [0, 0.13, 0.32, 0.56, 0.8, 1], up: [0, 0.08, 0.29, 0.6, 0.87, 1] },
  /** A skirt of scree under a sheer face */
  cliff: { across: [0, 0.3, 0.56, 0.66, 0.76, 0.86], up: [0, 0.09, 0.26, 0.55, 0.83, 1] },
  /** House fronts */
  street: { across: [0, 0, 0, 0, 0, 0], up: [0, 0.2, 0.4, 0.6, 0.8, 1] },
} as const;
/** The textures repeat after this many segments, unless the land says otherwise */
const REPEAT = 128;
/** Land rises and falls into its neighbours over this many segments (each way) where a zone starts or ends */
const BLEND = 60;
/** ...and changes from one kind to another over this many (each way) */
const FADE = 44;
/** Nothing is drawn nearer than this (world units): it's all off the sides of the screen by then */
const NEAREST = 1500;
/** Nearer than this, quads are one segment long, not STEP, so the texture keeps its perspective */
const FINE = 14000;
/** ...and for houses, whose straight lines show it more */
const FINE_STREET = 30000;

/** One side of the road: where the land's foot is and how wide it is (road half-widths), and its height (world units) */
interface Land {
  art: SideArt;
  shape: keyof typeof SHAPES;
  foot: number;
  width: number;
  height: number;
  /** How much the skyline rises and falls along the road (0..1, default 0.48) */
  vary?: number;
  /** Colour it's multiplied by (0..1, default as painted) */
  tint?: readonly [number, number, number];
  /** Segments per repeat of the picture (a multiple of STEP). Fewer where the road bends most, as bends stretch it */
  repeat?: number;
}
type Sides = readonly [left: Land | null, right: Land | null];
const both = (land: Land): Sides => [land, land];
const street = (art: SideArt, foot: number, height: number): Land => ({ art, shape: 'street', foot, width: 0, height, vary: 0 });

/** By zone name. Sides with nothing are open: the sea, mostly. */
const LAND: Readonly<Record<string, Sides>> = {
  // Lake District: Ullswater on the left with fells across it, then squeezed between two of them
  PATTERDALE: [
    { art: 'fell', shape: 'hill', foot: 6, width: 5, height: 20000 },
    { art: 'fell', shape: 'hill', foot: 3, width: 4.4, height: 16000 },
  ],
  'KIRKSTONE PASS': both({ art: 'fell', shape: 'hill', foot: 2.7, width: 4.6, height: 18500, tint: [1, 0.93, 0.9] }),
  'ALPINE SNOW PASS': both({ art: 'snow', shape: 'hill', foot: 2.8, width: 4.4, height: 21000 }),

  // Cliff roads: a jagged wall on one side, and the valley far below on the other (see valley.ts)
  CLIFFS: [{ art: 'crag', shape: 'cliff', foot: 2.15, width: 2.1, height: 25000, vary: 0.5, repeat: 96 }, null],
  BALCONY: [null, { art: 'crag', shape: 'cliff', foot: 2.15, width: 2.1, height: 25000, vary: 0.5, repeat: 96 }],

  // Deserts
  'VALLEY OF KINGS': both({ art: 'dunes', shape: 'hill', foot: 2.9, width: 3.9, height: 13500, vary: 0.55 }),
  'DESERT HIGHWAY': both({ art: 'redrock', shape: 'cliff', foot: 3, width: 3.8, height: 18500, vary: 0.65 }),
  'MOJAVE NEON STRIP': both(street('vegas', 3.7, 12500)),
  'ANCIENT RUINS': both({ art: 'ruins', shape: 'hill', foot: 2.9, width: 3.8, height: 15000 }),

  // Woods and hills
  'BLOSSOM HILLS': both({ art: 'blossom', shape: 'hill', foot: 2.6, width: 4, height: 15000 }),
  'AUTUMN ROADS': both({ art: 'autumn', shape: 'hill', foot: 2.6, width: 4, height: 16000 }),
  'DEEP FOREST': both({ art: 'forest', shape: 'hill', foot: 2.6, width: 4, height: 17000 }),
  'PALM CANOPY': both({ art: 'jungle', shape: 'hill', foot: 3.2, width: 4.6, height: 10000 }),
  'CYPRESS RIDGE': both({ art: 'tuscany', shape: 'hill', foot: 3, width: 4, height: 14500 }),

  // Coasts: land on the left, open sea on the right
  'AMALFI CLIFFS': [{ art: 'amalfi', shape: 'cliff', foot: 2.9, width: 2.3, height: 20000, vary: 0.35, repeat: 88 }, null],
  'COAST HIGHWAY': [{ art: 'headland', shape: 'hill', foot: 2.7, width: 2.9, height: 16000, repeat: 72 }, null],
  'VOLCANIC ATOLL': [{ art: 'basalt', shape: 'cliff', foot: 2.7, width: 2.3, height: 21000, repeat: 80 }, null],
  'SURF COAST': [{ art: 'beachDune', shape: 'hill', foot: 2.8, width: 3.2, height: 9500, repeat: 80 }, null],
  BOARDWALK: [{ art: 'beachDune', shape: 'hill', foot: 2.9, width: 3.2, height: 7000, repeat: 80 }, null],
  // (Low, so there's sky behind the palms and the odd hotel)
  'MIAMI BEACH': [{ art: 'beachDune', shape: 'hill', foot: 3.3, width: 4.6, height: 5600, vary: 0.6, repeat: 80 }, null],

  // Cities
  // (Behind the hotels on the pavement, which reach 4.2 out)
  'OCEAN DRIVE': both(street('miami', 4.5, 13000)),
  'MIDTOWN STRIP': both(street('miami', 3.4, 15500)),
  'SUNSET PROMENADE': [street('miami', 3.6, 13000), null],
  'NEON CITY': both(street('neon', 3.4, 18500)),
  'MIDNIGHT EXPRESSWAY': both(street('neon', 3.5, 17500)),
  'NEON CAUSEWAY': [street('neon', 3.6, 16000), null],
};
/** Is there rising land on this side (-1 left, 1 right) of a zone's road? */
export const hasLand = (zoneName: string, side: number): boolean => Boolean(LAND[zoneName]?.[side < 0 ? 0 : 1]);

/** On the inside of a bend the land stands back and drops, so you can see round it */
const INSIDE_LOOK = 90;
const INSIDE_BACK = 3.2;
const INSIDE_DROP = 0.35;
/** After a fork the land rises slowly, last of all on the side facing the other road: [start, end] segments */
const ENTRY_OUTER = [90, 480] as const;
const ENTRY_INNER = [300, 760] as const;

/** Pictures of single hills, which would rush past in front of the real thing */
const REPLACED = new Set(['fell', 'mesa', 'lavaCliff', 'glacierSpire']);
/** Offsets up to this belong to the roadside; beyond it, a street's houses are in the way */
const STREET_GAP = 0.15;

interface Section {
  /** Offsets (road half-widths) and heights (world units): the left side's points, then the right's */
  x: Float32Array;
  h: Float32Array;
}
interface Face {
  land: Land;
  light: number;
  /** Where one kind of land turns into another: the other one, and how much it shows */
  over: Land | null;
  overAlpha: number;
}
interface Strip {
  near: Section;
  far: Section;
  /** The STEP + 1 segments it runs along */
  segs: RoadSegment[];
  /** The segment it starts at */
  at: number;
  faces: [Face | null, Face | null];
}
/** Strips by the segment at their far end; and for props, the strip each segment is in */
const strips = new WeakMap<RoadSegment, Strip>();
const ground = new WeakMap<RoadSegment, { strip: Strip; t: number }>();

/** Smooth 0..1 noise along the road */
export function wave(at: number, seed: number): number {
  const i = Math.floor(at);
  const t = at - i;
  const hash = (n: number): number => {
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return lerp(hash(i), hash(i + 1), t * t * (3 - 2 * t));
}

const ramp = (at: number, [from, to]: readonly [number, number]): number => {
  const t = clamp((at - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** `inner`: for a road entered from a fork, the side the other road is on (-1 left, 1 right) */
export function installSides(route: Route, inner: -1 | 0 | 1 = 0): void {
  const road = route.segments;
  if (!road.some((s) => LAND[s.zoneName])) return;
  const landAt = (i: number, side: 0 | 1): Land | null => {
    const seg = road[i];
    // Forks and bridges are open
    return seg && seg.fork === 0 && seg.bridgeStep === undefined ? LAND[seg.zoneName]?.[side] ?? null : null;
  };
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
      // The zone's land, blended with its neighbours'
      let height = 0;
      let foot = 0;
      let width = 0;
      let vary = 0;
      let found = 0;
      let total = 0;
      for (let n = -BLEND; n <= BLEND; n += 6) {
        total++;
        const land = landAt(i + n, side);
        if (!land) continue;
        height += land.height;
        foot += land.foot;
        width += land.width;
        vary += land.vary ?? 0.48;
        found++;
      }
      foot = found ? foot / found : 6;
      width = found ? width / found : 6;
      vary = found ? vary / found : 0;
      height = (height / total) * (inner ? ramp(i, inner === dir ? ENTRY_INNER : ENTRY_OUTER) : 1);
      const land = landAt(i, side) ?? landAt(i - BLEND, side) ?? landAt(i + BLEND, side);
      const shape = SHAPES[land?.shape ?? 'hill'];
      const built = land?.shape === 'street';
      const inside = clamp((bend * dir) / 2.6, 0, 1);
      // Long whalebacks with lesser tops along them
      const seed = side + 1;
      const tops = 1 - vary + vary * (0.83 * wave(i / 95, seed) + 0.33 * wave(i / 27, seed + 5));
      const peak = height * tops * (built ? 1 : 1 - INSIDE_DROP * inside);
      foot += (built ? 0.5 : 1) * INSIDE_BACK * inside + (built ? 0 : 0.5 * wave(i / 40, seed + 9));
      for (let r = 0; r < ROWS; r++) {
        // Spurs and gullies: each row wanders in and out, most on the open hillside
        const rough = r === 0 || built ? 0 : (wave(i / 17 + r * 0.35, seed + 13) - 0.5) * 0.15 + (wave(i / 6, seed + 20 + r) - 0.5) * 0.05;
        x[side * ROWS + r] = dir * (foot + width * (shape.across[r] + rough * 0.8));
        h[side * ROWS + r] = peak * Math.max(0, shape.up[r] + (r === ROWS - 1 ? rough * 1.4 : rough * 0.5));
      }
    }
    sections.push({ x, h });
  }
  for (let k = 0; k + 1 < count; k++) {
    const near = sections[k];
    const far = sections[k + 1];
    const i = k * STEP;
    const face = (side: 0 | 1): Face | null => {
      const top = side * ROWS + ROWS - 1;
      if (Math.max(near.h[top], far.h[top]) < 250) return null;
      const a = near.x[side * ROWS + 3];
      const b = far.x[side * ROWS + 3];
      // Ground that closes in on the road ahead faces you, and catches the light
      const light = clamp(0.9 - (Math.abs(b) - Math.abs(a)) * 0.5, 0.74, 1);
      // The nearest land of this side, and the nearest that's different
      let land = landAt(i, side);
      for (let n = STEP; !land && n <= BLEND + STEP; n += STEP) land = landAt(i - n, side) ?? landAt(i + n, side);
      if (!land) return null;
      let over: Land | null = null;
      let overAlpha = 0;
      for (let n = STEP; !over && n < FADE; n += STEP) {
        for (const other of [landAt(i - n, side), landAt(i + n, side)]) {
          if (!other || other.art === land.art) continue;
          over = other;
          overAlpha = 0.5 * (1 - n / FADE);
        }
      }
      return { land, light, over, overAlpha };
    };
    const faces: Strip['faces'] = [face(0), face(1)];
    if (!faces[0] && !faces[1]) continue;
    const strip: Strip = { near, far, segs: road.slice(i, i + STEP + 1), at: i, faces };
    strips.set(road[i + STEP], strip);
    for (let n = 0; n < STEP; n++) {
      const seg = road[i + n];
      ground.set(seg, { strip, t: n / STEP });
      seg.sprites = seg.sprites.filter((p) => {
        const land = faces[p.offset < 0 ? 0 : 1]?.land;
        if (!land) return true;
        if (REPLACED.has(p.kind)) return false;
        const foot = Math.abs(near.x[p.offset < 0 ? 0 : ROWS]);
        return land.shape !== 'street' || Math.abs(p.offset) < foot - STREET_GAP;
      });
    }
  }
}

/**
 * Land comes up over the horizon, solid, where the view ends (this many segments before it it's
 * full height). Faded in, a whole hillside across a bend would be see-through.
 */
const RISE = 160;
let viewEnd = 0;
/** How far ahead the view goes this frame (segments) */
export function setViewEnd(segments: number): void {
  viewEnd = segments;
}
const risen = (p: SegmentPoint): number => {
  const t = clamp((viewEnd - 1 - p.camera.z / SEGMENT_LENGTH) / RISE, 0, 1);
  return t * (2 - t);
};
const screenY = (p: SegmentPoint, height: number): number => p.screen.y - (height * p.screen.scale * SCREEN_HEIGHT) / 2;

/** Where the ground is at `offset` across the road (screen y), up on the hillside or level with the road */
export function sidePropY(seg: RoadSegment, offset: number): number {
  const g = ground.get(seg);
  const side = offset < 0 ? 0 : 1;
  const land = g?.strip.faces[side]?.land;
  if (!g || !land || land.shape === 'street') return seg.p1.screen.y;
  const from = side * ROWS;
  const away = Math.abs(offset);
  const at = (s: Section): number => {
    for (let r = 1; r < ROWS; r++) {
      const x0 = Math.abs(s.x[from + r - 1]);
      const x1 = Math.abs(s.x[from + r]);
      if (away <= x1) return lerp(s.h[from + r - 1], s.h[from + r], clamp((away - x0) / Math.max(0.01, x1 - x0), 0, 1));
    }
    return s.h[from + ROWS - 1];
  };
  return screenY(seg.p1, lerp(at(g.strip.near), at(g.strip.far), g.t) * risen(seg.p1));
}

/** Corners and texture points of the quad being drawn (reused: hundreds are drawn each frame) */
const corners = [0, 0, 0, 0, 0, 0, 0, 0];
const uvs = [0, 0, 0, 0, 0, 0, 0, 0];

/**
 * Draws the stretch of land ending at `seg` (on both sides), if there is one. Called far to near
 * along with the scenery, before anything standing on or in front of it. `night` (0..1) lights
 * the windows.
 */
export function drawSides(
  ctx: DrawContext,
  seg: RoadSegment,
  { sides: art, sideGlow }: Pick<SpriteAtlas, 'sides' | 'sideGlow'>,
  night: number,
): void {
  const strip = strips.get(seg);
  if (!strip) return;
  const z = strip.segs[0].p1.camera.z;
  if (seg.p1.camera.z < NEAREST) return;
  const built = strip.faces.some((f) => f?.land.shape === 'street');
  const pieces = z < (built ? FINE_STREET : FINE) ? STEP : 1;
  const gpu = ctx as Partial<GpuContext>;
  const { near, far } = strip;
  const rows = z < PLAIN ? ALL_ROWS : FEW_ROWS;
  for (let piece = pieces - 1; piece >= 0; piece--) {
    const k0 = piece * (STEP / pieces);
    const k1 = k0 + STEP / pieces;
    const t0 = k0 / STEP;
    const t1 = k1 / STEP;
    const a = strip.segs[k0].p1;
    const b = strip.segs[k1].p1;
    // (Not on screen this frame if they aren't the right distance apart: their positions are left over)
    if (a.camera.z < NEAREST || Math.abs(b.camera.z - a.camera.z - (k1 - k0) * SEGMENT_LENGTH) > 1) continue;
    const clipA = strip.segs[k0].clip;
    const clipB = strip.segs[k1].clip;
    for (const side of [0, 1] as const) {
      const face = strip.faces[side];
      if (!face) continue;
      const riseA = risen(a);
      const riseB = risen(b);
      for (let k = 0; k + 1 < rows.length; k++) {
        const r = rows[k];
        const j = side * ROWS + r;
        const q = side * ROWS + rows[k + 1];
        let ax = a.screen.x + a.screen.w * lerp(near.x[j], far.x[j], t0);
        let bx = b.screen.x + b.screen.w * lerp(near.x[j], far.x[j], t1);
        const ax1 = a.screen.x + a.screen.w * lerp(near.x[q], far.x[q], t0);
        const bx1 = b.screen.x + b.screen.w * lerp(near.x[q], far.x[q], t1);
        if (Math.max(ax, bx, ax1, bx1) < 0 || Math.min(ax, bx, ax1, bx1) > SCREEN_WIDTH) continue;
        let ay = screenY(a, lerp(near.h[j], far.h[j], t0) * riseA);
        let by = screenY(b, lerp(near.h[j], far.h[j], t1) * riseB);
        let ay1 = screenY(a, lerp(near.h[q], far.h[q], t0) * riseA);
        let by1 = screenY(b, lerp(near.h[q], far.h[q], t1) * riseB);
        // Hidden below a nearer crest in the road
        if (ay1 >= clipA && by1 >= clipB) continue;
        const v = 1 - r / (ROWS - 1);
        const v1 = 1 - rows[k + 1] / (ROWS - 1);
        let va = v;
        let vb = v;
        if (ay > clipA && ay1 < clipA) {
          const t = (ay - clipA) / (ay - ay1);
          ax = lerp(ax, ax1, t);
          va = lerp(v, v1, t);
        }
        if (by > clipB && by1 < clipB) {
          const t = (by - clipB) / (by - by1);
          bx = lerp(bx, bx1, t);
          vb = lerp(v, v1, t);
        }
        // An end that's hidden altogether tapers to the crest, never over the road in front of it
        ay = Math.min(ay, clipA);
        ay1 = Math.min(ay1, clipA);
        by = Math.min(by, clipB);
        by1 = Math.min(by1, clipB);
        corners[0] = ax; corners[1] = ay; corners[2] = bx; corners[3] = by;
        corners[4] = bx1; corners[5] = by1; corners[6] = ax1; corners[7] = ay1;
        uvs[1] = va; uvs[3] = vb; uvs[5] = v1; uvs[7] = v1;
        if (gpu.imageQuad) {
          for (const land of [face.land, face.over]) {
            if (!land) continue;
            ctx.globalAlpha = land === face.land ? 1 : face.overAlpha;
            const repeat = land.repeat ?? REPEAT;
            uvs[0] = uvs[6] = ((strip.at % repeat) + k0) / repeat;
            uvs[2] = uvs[4] = ((strip.at % repeat) + k1) / repeat;
            const [red, green, blue] = land.tint ?? WHITE;
            gpu.imageQuad(art[land.art], corners, uvs, face.light * red, face.light * green, face.light * blue);
            const glow = night > 0.02 && land === face.land ? sideGlow[land.art] : undefined;
            if (glow) {
              ctx.globalCompositeOperation = 'lighter';
              gpu.setEmissive?.(WINDOW_BLOOM);
              ctx.globalAlpha = night;
              gpu.imageQuad(glow, corners, uvs, 1, 1, 1);
              gpu.setEmissive?.(true);
              ctx.globalCompositeOperation = 'source-over';
            }
          }
        } else {
          ctx.globalAlpha = 1;
          ctx.fillStyle = seg.grassDark;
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
  }
  ctx.globalAlpha = 1;
}
const WHITE = [1, 1, 1] as const;
/** Further off than this (world units) the cross-sections are drawn with fewer points */
const PLAIN = 90000;
const ALL_ROWS = [0, 1, 2, 3, 4, 5];
const FEW_ROWS = [0, 2, 5];
/** How strongly lit windows bleed light at night */
const WINDOW_BLOOM = 0.45;
