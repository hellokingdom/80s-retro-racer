import { BASE_SCREEN_WIDTH } from '../engine/constants';
import { createCanvas, hash2, shadeHex } from './spriteKit';

/**
 * Distinct classic 80s/90s arcade backdrop themes (SEGA Super Scaler / OutRun style).
 * Every biome/course maps to one of these 12 handcrafted parallax horizon vistas, each with:
 * - `mountains`: seamless wrapping far vista (960×184)
 * - `hills`: seamless wrapping midground skyline/foothills (960×98)
 * - `clouds`: seamless wrapping stylized arcade cumulus cloud deck (960×128)
 * - `groundHorizon`: ground base colour just below the horizon line
 */
export type BackdropId =
  | 'miami'
  | 'beach'
  | 'coast'
  | 'neon'
  | 'expressway'
  | 'causeway'
  | 'blossom'
  | 'woods'
  | 'lakes'
  | 'alpine'
  | 'cliffs'
  | 'canyon'
  | 'amalfi'
  | 'autumn'
  | 'ruins'
  | 'egypt'
  | 'desert'
  | 'mojave'
  | 'volcanic';

export interface BackdropSet {
  id: BackdropId;
  label: string;
  mountains: HTMLCanvasElement;
  hills: HTMLCanvasElement;
  clouds: HTMLCanvasElement;
  groundHorizon: string;
}

export const ALL_BACKDROP_IDS: readonly BackdropId[] = [
  'miami',
  'beach',
  'coast',
  'neon',
  'expressway',
  'causeway',
  'blossom',
  'woods',
  'lakes',
  'alpine',
  'cliffs',
  'canyon',
  'amalfi',
  'autumn',
  'ruins',
  'egypt',
  'desert',
  'mojave',
  'volcanic',
];

/** Maps segment zone names (from track.ts ZONES) to their matching backdrop vista */
const ZONE_NAME_TO_BACKDROP: Record<string, BackdropId> = {
  'OCEAN DRIVE': 'miami',
  'PALM CANOPY': 'miami',
  'SUNSET PROMENADE': 'miami',
  'MIDTOWN STRIP': 'miami',
  'THE FORK': 'miami',

  'MIAMI BEACH': 'beach',
  'BOARDWALK': 'beach',
  'SURF COAST': 'beach',
  'COAST ROAD': 'beach',
  'COAST FORK': 'beach',
  'SHORE FORK': 'beach',

  'VOLCANIC ATOLL': 'volcanic',

  'COAST HIGHWAY': 'coast',

  'NEON CITY': 'neon',
  'NEON FORK': 'neon',
  'MIDNIGHT EXPRESSWAY': 'expressway',

  'NEON CAUSEWAY': 'causeway',

  'BLOSSOM HILLS': 'blossom',
  'FOREST ROAD': 'blossom',
  'FOREST FORK': 'blossom',

  'DEEP FOREST': 'woods',
  'WOODS FORK': 'woods',

  'PATTERDALE': 'lakes',
  'KIRKSTONE PASS': 'lakes',

  'ALPINE SNOW PASS': 'alpine',
  CLIFFS: 'cliffs',
  BALCONY: 'cliffs',

  'AMALFI CLIFFS': 'amalfi',
  'CYPRESS RIDGE': 'canyon',

  'AUTUMN ROADS': 'autumn',

  'ANCIENT RUINS': 'ruins',
  'RUINS FORK': 'ruins',

  'VALLEY OF KINGS': 'egypt',

  'DESERT HIGHWAY': 'desert',
  'MOJAVE NEON STRIP': 'mojave',
};

/**
 * Vistas across open sea: how many rows of water are painted along the bottom of `mountains`.
 * They're drawn with that waterline on the horizon, where the game's own sea takes over, and
 * without their `hills`, which would stand in the middle of it. (`cliffs` looks out over a valley
 * the game draws itself in the same way: see engine/valley.ts.)
 */
export const SEA_VISTAS: Partial<Record<BackdropId, number>> = { cliffs: 9, beach: 28, coast: 13, volcanic: 14, amalfi: 10, causeway: 32 };

export function backdropForZoneName(zoneName: string): BackdropId {
  return ZONE_NAME_TO_BACKDROP[zoneName] ?? 'miami';
}

// ============================================================================
// Shared seamless procedural helpers for classic arcade vistas
// ============================================================================

const W = BASE_SCREEN_WIDTH;
const MTN_H = 184;
const HILL_H = 98;
const CLOUD_H = 128;

/** Seamless wrapping ridged mountain profile (midpoint displacement, folded for crisp peaks) */
function makeRidge(
  seed: number,
  amp: number,
  base: number,
  samples = 64,
  roughness = 0.7,
): (x: number) => number {
  let s = seed >>> 0;
  const rnd = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const h = new Array<number>(samples).fill(0);
  const stride = Math.max(4, samples / 4);
  for (let i = 0; i < samples; i += stride) h[i] = rnd();
  let disp = 0.55;
  for (let step = stride / 2; step >= 1; step /= 2) {
    for (let i = 0; i < samples; i += step * 2) {
      const a = h[i];
      const b = h[(i + step * 2) % samples];
      h[i + step] = (a + b) / 2 + (rnd() - 0.5) * 2 * disp;
    }
    disp *= roughness;
  }
  for (let i = 0; i < samples; i++) h[i] = 1 - Math.abs(h[i] * 2 - 1);
  const lo = Math.min(...h);
  const hi = Math.max(...h);
  const span = Math.max(0.001, hi - lo);
  return (x: number): number => {
    const f = ((((x / W) * samples) % samples) + samples) % samples;
    const i = Math.floor(f);
    const v = h[i] + (h[(i + 1) % samples] - h[i]) * (f - i);
    return Math.round(base - ((v - lo) / span) * amp);
  };
}

/** Seamless wrapping gentle sinusoidal hills */
function makeWave(
  base: number,
  harmonics: ReadonlyArray<[freq: number, amp: number, phase: number]>,
): (x: number) => number {
  return (x: number): number => {
    const t = (x / W) * Math.PI * 2;
    let y = base;
    for (const [f, a, p] of harmonics) y -= Math.sin(t * f + p) * a;
    return Math.round(y);
  };
}

function fillProfile(
  ctx: CanvasRenderingContext2D,
  height: number,
  profile: (x: number) => number,
  fill: string | CanvasGradient,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= W; x += 2) ctx.lineTo(x, profile(x));
  ctx.lineTo(W, height);
  ctx.closePath();
  ctx.fill();
}

/** Draws a rectangle seamlessly wrapped across the 960px tile boundary */
function wrapRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  const rx = ((Math.round(x) % W) + W) % W;
  ctx.fillRect(rx, Math.round(y), Math.round(w), Math.round(h));
  if (rx + w > W) ctx.fillRect(rx - W, Math.round(y), Math.round(w), Math.round(h));
}

/** Draws a polygon seamlessly wrapped across the 960px tile boundary */
function wrapPoly(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<[number, number]>,
  fill: string | CanvasGradient,
): void {
  ctx.fillStyle = fill;
  for (const dx of [0, -W, W]) {
    let inRange = false;
    for (const [px] of pts) {
      if (px + dx >= -4 && px + dx <= W + 4) {
        inRange = true;
        break;
      }
    }
    if (!inRange) continue;
    ctx.beginPath();
    ctx.moveTo(Math.round(pts[0][0] + dx), Math.round(pts[0][1]));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(Math.round(pts[i][0] + dx), Math.round(pts[i][1]));
    }
    ctx.closePath();
    ctx.fill();
  }
}

/** Classic faceted arcade mountain shading: sunlit slope faces, shaded faces, crisp snow/rim */
function shadeMountainFacets(
  ctx: CanvasRenderingContext2D,
  height: number,
  ridge: (x: number) => number,
  opts: {
    litColor: string;
    litAlpha?: number;
    shadowColor: string;
    rimColor?: string;
    snowLine?: number;
    snowLit?: string;
    snowShade?: string;
    facetDepth?: number;
    sunFromRight?: boolean;
  },
): void {
  const depthMax = opts.facetDepth ?? 58;
  const dir = opts.sunFromRight ? -1 : 1;
  for (let x = 0; x < W; x += 2) {
    const y = ridge(x);
    const l = ridge(x - 2);
    const r = ridge(x + 2);
    const slope = (r - l) * dir;
    const depth = Math.min(depthMax, height - y);
    if (slope > 0) {
      const g = ctx.createLinearGradient(0, y, 0, y + depth);
      g.addColorStop(0, opts.litColor);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = opts.litAlpha ?? 0.65;
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 2, depth);
      ctx.globalAlpha = 1;
    } else if (slope < 0) {
      ctx.fillStyle = opts.shadowColor;
      ctx.fillRect(x, y, 2, depth);
    }
    // High-peak snowcaps (jagged snowline using ridge slope)
    if (opts.snowLine !== undefined && y < opts.snowLine) {
      const snowH = Math.max(2, Math.round((opts.snowLine - y) * 0.72 + (slope > 0 ? 4 : 1)));
      ctx.fillStyle = slope >= 0 ? (opts.snowLit ?? '#fff8ff') : (opts.snowShade ?? '#9eb8e6');
      ctx.fillRect(x, y, 2, snowH);
    }
    // Crisp arcade top highlight rim
    if (opts.rimColor && slope >= 0) {
      ctx.fillStyle = opts.rimColor;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

/** Tiny silhouette palm tree on a hill crest */
function drawTinyPalm(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  h: number,
  lean: number,
  color: string,
): void {
  for (let k = 0; k < h; k++) {
    wrapRect(ctx, x + Math.round((k * k * lean) / (h * 3)), baseY - k, 2, 1, color);
  }
  const tx = x + Math.round((h * lean) / 3);
  const ty = baseY - h;
  for (const [dx, dy] of [
    [-5, 1],
    [-4, -1],
    [-1, -2],
    [2, -2],
    [4, -1],
    [5, 1],
    [-3, 2],
    [3, 2],
  ] as const) {
    wrapRect(ctx, tx + Math.min(0, dx), ty + Math.min(0, dy), Math.abs(dx) + 1, 1, color);
  }
}

/** Tiny silhouette cypress spire on a hill crest */
function drawTinyCypress(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  h: number,
  color: string,
  litColor?: string,
): void {
  for (let k = 0; k < h; k++) {
    const t = k / Math.max(1, h - 1);
    const w = t < 0.15 ? 2 : Math.max(1, Math.round((1 - (t - 0.15) * 0.92) * 5));
    wrapRect(ctx, x - Math.floor(w / 2), baseY - k, w, 1, color);
    if (litColor && w >= 2) wrapRect(ctx, x - Math.floor(w / 2), baseY - k, 1, 1, litColor);
  }
}

/** Tiny layered pine silhouette on a hill crest */
function drawTinyPine(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  h: number,
  color: string,
  litColor?: string,
): void {
  for (let k = 0; k < h; k++) {
    const t = k / Math.max(1, h - 1);
    const tier = ((k * 3) % 5) / 5;
    const w = Math.max(1, Math.round((1 - t * 0.85) * 9 * (0.65 + 0.45 * (1 - tier))));
    wrapRect(ctx, x - Math.floor(w / 2), baseY - k, w, 1, color);
    if (litColor && w >= 3) wrapRect(ctx, x - Math.floor(w / 2), baseY - k, 2, 1, litColor);
  }
}

/**
 * Stylized 80s/90s OutRun / SEGA Super Scaler flat-bottomed cumulus clouds!
 * Crisp stepped pixel-art puffs with bright white/cream crowns, warm pastel mid-tones,
 * and tinted flat bases that drift across the colourful sky.
 */
function createArcadeClouds(
  seed: number,
  palette: { crown: string; mid: string; base: string; rim: string },
  density: 'full' | 'high' | 'wispy' | 'dramatic' = 'full',
): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(W, CLOUD_H);
  const count = density === 'wispy' ? 6 : density === 'high' ? 8 : density === 'dramatic' ? 11 : 9;

  // Draw distant flat horizon cloud streaks first (classic OutRun multi-band depth!)
  const streakCount = density === 'wispy' ? 5 : 9;
  for (let i = 0; i < streakCount; i++) {
    const sx = Math.round(hash2(i, 1, seed) * W);
    const sy = CLOUD_H - 12 - Math.floor(hash2(i, 2, seed) * 28);
    const sw = 68 + Math.floor(hash2(i, 3, seed) * 110);
    const sh = 3 + Math.floor(hash2(i, 4, seed) * 4);
    wrapRect(ctx, sx, sy, sw, sh, palette.base);
    wrapRect(ctx, sx + 8, sy - 2, sw - 16, 2, palette.mid);
    wrapRect(ctx, sx + 18, sy - 3, Math.max(10, sw - 36), 2, palette.crown);
  }

  // Main billowing flat-bottomed Super Scaler cumulus formations
  for (let i = 0; i < count; i++) {
    const cx = Math.round(((i + 0.35 + (hash2(i, 11, seed) - 0.5) * 0.55) / count) * W);
    const baseY =
      density === 'high'
        ? CLOUD_H - 36 - Math.floor(hash2(i, 12, seed) * 34)
        : CLOUD_H - 18 - Math.floor(hash2(i, 12, seed) * 42);
    const spanW = (density === 'wispy' ? 62 : 76) + Math.floor(hash2(i, 13, seed) * 86);
    const puffs = density === 'wispy' ? 4 : 5 + Math.floor(hash2(i, 14, seed) * 4);

    // Collect puff circles (flat bottom cut off at baseY)
    const circles: Array<{ x: number; y: number; r: number }> = [];
    for (let p = 0; p < puffs; p++) {
      const u = puffs === 1 ? 0.5 : p / (puffs - 1);
      const arch = Math.sin(u * Math.PI);
      const px = cx - spanW / 2 + u * spanW;
      const r =
        (density === 'dramatic' ? 14 : density === 'wispy' ? 9 : 12) +
        arch * (density === 'dramatic' ? 24 : density === 'wispy' ? 11 : 19) +
        hash2(i * 7 + p, 15, seed) * 8;
      const py = baseY - r * (0.42 + arch * 0.34);
      circles.push({ x: px, y: py, r });
    }

    // Paint in crisp 2px pixel-art horizontal scanlines for that authentic 16-bit Super Scaler look
    const minY = Math.max(4, Math.floor(Math.min(...circles.map((c) => c.y - c.r))));
    for (let y = minY; y <= baseY; y += 2) {
      // Find covered horizontal segments across all circles at row y
      const rel = (y - minY) / Math.max(1, baseY - minY);
      for (const c of circles) {
        const dy = y - c.y;
        if (Math.abs(dy) >= c.r) continue;
        const hw = Math.sqrt(c.r * c.r - dy * dy);
        const x0 = Math.round(c.x - hw);
        const w = Math.max(2, Math.round(hw * 2));
        // Base shadow band at the flat underside
        const col =
          rel > 0.78
            ? palette.base
            : rel > 0.54
              ? palette.mid
              : rel < 0.24
                ? palette.rim
                : palette.crown;
        wrapRect(ctx, x0, y, w, 2, col);
      }
      // Sunlit upper-left highlights on upper puffs
      if (rel < 0.65) {
        for (const c of circles) {
          const dy = y - (c.y - c.r * 0.14);
          const rr = c.r * 0.78;
          if (Math.abs(dy) >= rr) continue;
          const hw = Math.sqrt(rr * rr - dy * dy);
          wrapRect(
            ctx,
            Math.round(c.x - hw * 0.85),
            y,
            Math.max(2, Math.round(hw * 1.1)),
            2,
            rel < 0.32 ? palette.rim : palette.crown,
          );
        }
      }
    }
    // Crisp flat cloud bottom shadow bar
    wrapRect(ctx, cx - spanW * 0.52, baseY, spanW * 1.04, 3, palette.base);
  }

  return canvas;
}

// ============================================================================
// 1. MIAMI — Tropical Coastal Peaks + South Beach Art Deco Pastel Skyline
// ============================================================================

function createMiamiBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(19, 76, MTN_H - 44, 64, 0.7);
  const mid = makeRidge(7, 102, MTN_H - 18, 64, 0.68);
  const near = makeRidge(31, 68, MTN_H - 4, 64, 0.66);

  const farGrad = mCtx.createLinearGradient(0, MTN_H - 125, 0, MTN_H);
  farGrad.addColorStop(0, '#7c5ec4');
  farGrad.addColorStop(1, '#58449c');
  fillProfile(mCtx, MTN_H, far, farGrad);

  const midGrad = mCtx.createLinearGradient(0, MTN_H - 120, 0, MTN_H);
  midGrad.addColorStop(0, '#4f3a8f');
  midGrad.addColorStop(0.65, '#342c72');
  midGrad.addColorStop(1, '#1f2358');
  fillProfile(mCtx, MTN_H, mid, midGrad);
  shadeMountainFacets(mCtx, MTN_H, mid, {
    litColor: '#ff90c8',
    litAlpha: 0.48,
    shadowColor: 'rgba(22, 16, 56, 0.34)',
    rimColor: 'rgba(255, 198, 232, 0.75)',
    facetDepth: 54,
  });

  const nearGrad = mCtx.createLinearGradient(0, MTN_H - 76, 0, MTN_H);
  nearGrad.addColorStop(0, '#272a62');
  nearGrad.addColorStop(1, '#162148');
  fillProfile(mCtx, MTN_H, near, nearGrad);
  shadeMountainFacets(mCtx, MTN_H, near, {
    litColor: '#56e6f5',
    litAlpha: 0.28,
    shadowColor: 'rgba(10, 12, 34, 0.3)',
    rimColor: '#ff66b2',
    facetDepth: 28,
  });

  // Midground: Iconic Miami Art Deco waterfront skyline + palm silhouettes
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const backTowers = ['#3a3c7c', '#453880', '#31447a'];
  for (let i = 0; i < 28; i++) {
    const bx = Math.round((i / 28) * W + hash2(i, 1, 14) * 18);
    const bw = 12 + Math.floor(hash2(i, 2, 14) * 16);
    const bh = 32 + Math.floor(hash2(i, 3, 14) * 44);
    wrapRect(hCtx, bx, HILL_H - bh, bw, bh, backTowers[i % backTowers.length]);
    wrapRect(hCtx, bx, HILL_H - bh, bw, 2, 'rgba(255, 195, 230, 0.45)');
    for (let wy = HILL_H - bh + 5; wy < HILL_H - 6; wy += 4) {
      for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) {
        if (hash2(wx, wy, 14) > 0.65) {
          wrapRect(hCtx, wx, wy, 1, 2, hash2(wx, wy, 15) > 0.5 ? '#ffe39a' : '#8bf5ff');
        }
      }
    }
  }

  // Rolling palm-lined waterfront ridge
  const hill = makeWave(HILL_H - 20, [
    [3, 10, 0.3],
    [7, 5, 1.4],
  ]);
  fillProfile(hCtx, HILL_H, hill, '#16264a');
  for (let i = 0; i < 20; i++) {
    const px = Math.round((i / 20) * W + hash2(i, 6, 14) * 28);
    drawTinyPalm(hCtx, px, hill(px), 10 + Math.floor(hash2(i, 7, 14) * 8), hash2(i, 8, 14) > 0.5 ? 1 : -1, '#0e1936');
  }

  // Front Art Deco pastel high-rises & stepped Miami hotels
  const decoBody = ['#262e5c', '#2e2759', '#1e355c', '#33295c'];
  const decoRim = ['#ff7eb8', '#52f0ff', '#ffe47a', '#9af5d8'];
  for (let i = 0; i < 22; i++) {
    const bx = Math.round((i / 22) * W + ((i * 23) % 17));
    const bw = 15 + ((i * 11) % 18);
    const bh = 22 + ((i * 19) % 44);
    const by = HILL_H - bh;
    const accent = decoRim[i % decoRim.length];
    wrapRect(hCtx, bx - 1, by - 1, bw + 2, bh + 1, '#0a0f26');
    wrapRect(hCtx, bx, by, bw, bh, decoBody[i % decoBody.length]);
    wrapRect(hCtx, bx, by, 2, bh, shadeHex(decoBody[i % decoBody.length], 0.25));
    // Stepped Art Deco crown + neon roofline
    wrapRect(hCtx, bx + 3, by - 4, Math.max(4, bw - 6), 4, decoBody[i % decoBody.length]);
    wrapRect(hCtx, bx + 1, by, bw - 2, 1, accent);
    if (i % 3 === 0) {
      wrapRect(hCtx, bx + Math.floor(bw / 2), by - 13, 1, 9, '#4c5892');
      wrapRect(hCtx, bx + Math.floor(bw / 2) - 1, by - 14, 3, 2, '#ff3d68');
    }
    for (let wy = by + 4; wy < HILL_H - 5; wy += 5) {
      const floorOn = hash2(i, wy, 22) > 0.22;
      for (let wx = bx + 3; wx < bx + bw - 3; wx += 4) {
        if (!floorOn || hash2(wx, wy, i + 4) < 0.34) continue;
        wrapRect(hCtx, wx, wy, 2, 2, accent);
      }
    }
  }

  return {
    id: 'miami',
    label: 'MIAMI STRIP',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(101, {
      rim: '#ffffff',
      crown: '#fff5eb',
      mid: '#ffcce0',
      base: '#9aa8e8',
    }),
    groundHorizon: '#1c5e63',
  };
}

// ============================================================================
// 2. BEACH / SURF — OutRun "Coconut Beach" Tropical Islands, Turquoise Bay & Yachts
// ============================================================================

function createBeachBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Sparkling distant tropical ocean horizon band
  const seaTop = MTN_H - 34;
  const seaGrad = mCtx.createLinearGradient(0, seaTop, 0, MTN_H);
  seaGrad.addColorStop(0, '#1ab0e8');
  seaGrad.addColorStop(0.5, '#19c7e6');
  seaGrad.addColorStop(1, '#26d6ea');
  mCtx.fillStyle = seaGrad;
  mCtx.fillRect(0, seaTop, W, 34);
  // Crisp sun glints dancing across the water
  for (let i = 0; i < 90; i++) {
    const gx = Math.round(hash2(i, 1, 202) * W);
    const gy = seaTop + 3 + Math.floor(hash2(i, 2, 202) * 26);
    const gw = 4 + Math.floor(hash2(i, 3, 202) * 14);
    wrapRect(mCtx, gx, gy, gw, 1, i % 3 === 0 ? '#ffffff' : '#aef7ff');
  }

  // Distant volcanic & tropical resort islands rising out of the sea
  const islands: Array<[cx: number, halfW: number, peakH: number, subPeak: number, col: string, lit: string]> = [
    [130, 128, 86, 0.35, '#2b6f99', '#67d4c0'],
    [350, 96, 62, -0.3, '#2d7aa6', '#7ce0c4'],
    [575, 146, 108, 0.22, '#24658f', '#5dc9b8'],
    [820, 110, 74, -0.25, '#2e7ca8', '#7be3cc'],
  ];
  for (const [cx, hw, ph, sub, col, lit] of islands) {
    const base = seaTop + 4;
    const pts: Array<[number, number]> = [
      [cx - hw, base],
      [cx - hw * 0.65, base - ph * 0.42],
      [cx - hw * 0.25, base - ph * (sub < 0 ? 0.92 : 0.68)],
      [cx + hw * 0.08, base - ph],
      [cx + hw * 0.42, base - ph * (sub > 0 ? 0.78 : 0.48)],
      [cx + hw * 0.78, base - ph * 0.28],
      [cx + hw, base],
    ];
    wrapPoly(mCtx, pts, col);
    // Sunlit left-facing volcanic slopes (classic OutRun vibrant cyan-emerald shading)
    wrapPoly(
      mCtx,
      [
        [cx - hw * 0.85, base],
        [cx - hw * 0.65, base - ph * 0.42],
        [cx - hw * 0.25, base - ph * (sub < 0 ? 0.92 : 0.68)],
        [cx + hw * 0.08, base - ph],
        [cx + hw * 0.02, base],
      ],
      lit,
    );
    // Sandy beach strip & white foam around each island base
    wrapRect(mCtx, cx - hw + 6, base - 3, hw * 2 - 12, 3, '#f7df9c');
    wrapRect(mCtx, cx - hw + 2, base, hw * 2 - 4, 2, '#eefcff');
  }

  // Tiny white-sailed yachts dotting the distant turquoise horizon
  for (const [sx, sy, sc] of [
    [250, seaTop + 8, 1],
    [458, seaTop + 14, 1.3],
    [712, seaTop + 9, 0.9],
    [912, seaTop + 13, 1.2],
  ] as const) {
    const h = Math.round(13 * sc);
    wrapPoly(
      mCtx,
      [
        [sx, sy - h],
        [sx + Math.round(7 * sc), sy - 2],
        [sx, sy - 2],
      ],
      '#fffef5',
    );
    wrapPoly(
      mCtx,
      [
        [sx - 1, sy - Math.round(h * 0.8)],
        [sx - Math.round(5 * sc), sy - 2],
        [sx - 1, sy - 2],
      ],
      '#ffd5e8',
    );
    wrapRect(mCtx, sx - Math.round(6 * sc), sy - 2, Math.round(14 * sc), 2, '#ff4d7d');
    wrapRect(mCtx, sx - Math.round(7 * sc), sy, Math.round(16 * sc), 1, '#ffffff');
  }

  // Midground: sunlit sandy coves, resort palm islets & distant beach hotels
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const cove = makeWave(HILL_H - 18, [
    [2, 14, 0.6],
    [5, 7, 2.2],
  ]);
  const coveGrad = hCtx.createLinearGradient(0, HILL_H - 42, 0, HILL_H);
  coveGrad.addColorStop(0, '#2a8f7a');
  coveGrad.addColorStop(0.6, '#1f7066');
  coveGrad.addColorStop(1, '#d9bd82');
  fillProfile(hCtx, HILL_H, cove, coveGrad);
  for (let x = 0; x < W; x += 2) {
    wrapRect(hCtx, x, cove(x), 2, 2, '#6df0c8');
  }
  // White beachfront resort blocks tucked into the headland
  for (const [rx, rw, rh, trim] of [
    [90, 34, 24, '#ff6ca8'],
    [130, 26, 30, '#2cf6ff'],
    [515, 38, 28, '#ffe066'],
    [560, 28, 22, '#ff6ca8'],
    [830, 30, 26, '#5cf2d6'],
  ] as const) {
    const by = cove(rx) - rh + 8;
    wrapRect(hCtx, rx, by, rw, rh, '#fff4e6');
    wrapRect(hCtx, rx + rw - 5, by, 5, rh, '#d9b8c4');
    wrapRect(hCtx, rx, by, rw, 2, trim);
    for (let wy = by + 4; wy < by + rh - 4; wy += 4) {
      for (let wx = rx + 3; wx < rx + rw - 6; wx += 5) {
        wrapRect(hCtx, wx, wy, 3, 2, '#2d7aa6');
      }
    }
  }
  // Tropical palm fringes along the coves
  for (let i = 0; i < 24; i++) {
    const px = Math.round((i / 24) * W + hash2(i, 8, 202) * 24);
    drawTinyPalm(hCtx, px, cove(px), 9 + Math.floor(hash2(i, 9, 202) * 9), hash2(i, 10, 202) > 0.5 ? 1 : -1, '#125c4c');
  }

  return {
    id: 'beach',
    label: 'COCONUT BEACH',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      202,
      {
        rim: '#ffffff',
        crown: '#fffcf2',
        mid: '#ffe2e8',
        base: '#8fd2f7',
      },
      'dramatic',
    ),
    groundHorizon: '#e8cb8e',
  };
}

// ============================================================================
// 3. COAST HIGHWAY — Sunlit Mediterranean / Big Sur Cliffs, Headlands & Lighthouse
// ============================================================================

function createCoastBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(41, 90, MTN_H - 42, 64, 0.68);
  const headland = makeRidge(53, 108, MTN_H - 14, 48, 0.64);

  fillProfile(mCtx, MTN_H, far, '#6c8ec9');
  shadeMountainFacets(mCtx, MTN_H, far, {
    litColor: '#b5d6ff',
    litAlpha: 0.45,
    shadowColor: 'rgba(42, 68, 128, 0.28)',
    facetDepth: 48,
  });

  const headGrad = mCtx.createLinearGradient(0, MTN_H - 125, 0, MTN_H);
  headGrad.addColorStop(0, '#c89a64');
  headGrad.addColorStop(0.55, '#9d7652');
  headGrad.addColorStop(1, '#587854');
  fillProfile(mCtx, MTN_H, headland, headGrad);
  shadeMountainFacets(mCtx, MTN_H, headland, {
    litColor: '#ffe3a8',
    litAlpha: 0.58,
    shadowColor: 'rgba(48, 42, 76, 0.36)',
    rimColor: '#fff2c4',
    facetDepth: 66,
  });
  // Turquoise sea strip at the foot of the headlands
  mCtx.fillStyle = '#1fa8d4';
  mCtx.fillRect(0, MTN_H - 14, W, 14);
  mCtx.fillStyle = '#d9faff';
  mCtx.fillRect(0, MTN_H - 15, W, 2);

  // Midground: Terraced coastal hills, Mediterranean cypresses, whitewashed villas & distant lighthouse
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const ridge = makeWave(HILL_H - 28, [
    [2, 16, 1.1],
    [5, 9, 0.2],
    [9, 4, 2.5],
  ]);
  const rGrad = hCtx.createLinearGradient(0, HILL_H - 58, 0, HILL_H);
  rGrad.addColorStop(0, '#5a8f4a');
  rGrad.addColorStop(0.55, '#477542');
  rGrad.addColorStop(1, '#365a38');
  fillProfile(hCtx, HILL_H, ridge, rGrad);
  // Warm limestone cliff bands on steeper slopes
  for (let x = 0; x < W; x += 2) {
    const y = ridge(x);
    wrapRect(hCtx, x, y, 2, 2, '#99c96c');
    if (ridge(x + 4) - y > 1) {
      wrapRect(hCtx, x, y + 4, 2, Math.min(26, HILL_H - y - 4), 'rgba(218, 184, 134, 0.55)');
    }
  }
  // Terracotta-roofed coastal villas nestled on the headland
  for (const [vx, vw, vh] of [
    [160, 18, 12],
    [182, 14, 15],
    [200, 16, 10],
    [610, 20, 13],
    [634, 16, 16],
    [654, 14, 11],
  ] as const) {
    const vy = ridge(vx) - vh + 6;
    wrapRect(hCtx, vx, vy, vw, vh, '#fff2df');
    wrapRect(hCtx, vx - 1, vy - 3, vw + 2, 3, '#d95d39');
    wrapRect(hCtx, vx + 3, vy + 3, 3, 4, '#2b4a6e');
    wrapRect(hCtx, vx + vw - 6, vy + 3, 3, 4, '#2b4a6e');
  }
  // Distant red-and-white lighthouse on the highest promontory
  const lx = 410;
  const ly = ridge(lx);
  wrapRect(hCtx, lx - 3, ly - 24, 6, 26, '#fff8f0');
  wrapRect(hCtx, lx - 3, ly - 18, 6, 5, '#e8384f');
  wrapRect(hCtx, lx - 3, ly - 8, 6, 5, '#e8384f');
  wrapRect(hCtx, lx - 4, ly - 28, 8, 4, '#ffe96b');
  wrapRect(hCtx, lx - 3, ly - 31, 6, 3, '#e8384f');

  for (let i = 0; i < 24; i++) {
    const cx = Math.round((i / 24) * W + hash2(i, 3, 303) * 26);
    drawTinyCypress(hCtx, cx, ridge(cx) + 2, 11 + Math.floor(hash2(i, 4, 303) * 9), '#20452e', '#4c7a48');
  }

  return {
    id: 'coast',
    label: 'COAST HIGHWAY',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      303,
      {
        rim: '#ffffff',
        crown: '#fff8ec',
        mid: '#f5d9cf',
        base: '#8db4e6',
      },
      'full',
    ),
    groundHorizon: '#6c8f4c',
  };
}

// ============================================================================
// 4. NEON CITY / CAUSEWAY — Synthwave Chrome Peaks + Cyber-Metropolis & Bridge
// ============================================================================

function createNeonBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(71, 88, MTN_H - 50, 64, 0.72);
  const front = makeRidge(83, 110, MTN_H - 12, 64, 0.7);

  // Far synthwave peaks
  fillProfile(mCtx, MTN_H, far, '#4f2082');

  // Faceted magenta/cyan-lit cyber mountains
  const mGrad = mCtx.createLinearGradient(0, MTN_H - 122, 0, MTN_H);
  mGrad.addColorStop(0, '#3e1670');
  mGrad.addColorStop(0.6, '#230d4f');
  mGrad.addColorStop(1, '#140836');
  fillProfile(mCtx, MTN_H, front, mGrad);
  shadeMountainFacets(mCtx, MTN_H, front, {
    litColor: '#ff3fa8',
    litAlpha: 0.62,
    shadowColor: 'rgba(10, 4, 30, 0.42)',
    rimColor: '#48f6ff',
    facetDepth: 64,
  });

  // Towering distant cyber-skyline silhouettes right in front of the mountains
  for (let i = 0; i < 34; i++) {
    const bx = Math.round((i / 34) * W + hash2(i, 1, 404) * 16);
    const bw = 11 + Math.floor(hash2(i, 2, 404) * 18);
    const bh = 38 + Math.floor(hash2(i, 3, 404) * 72);
    const by = MTN_H - bh;
    wrapRect(mCtx, bx, by, bw, bh, '#181040');
    wrapRect(mCtx, bx, by, bw, 2, i % 2 === 0 ? '#2cf6ff' : '#ff2a85');
    if (i % 4 === 0) {
      wrapRect(mCtx, bx + Math.floor(bw / 2), by - 16, 2, 16, '#392878');
      wrapRect(mCtx, bx + Math.floor(bw / 2) - 1, by - 18, 4, 2, '#ff2a85');
    }
    const winCol = ['#2cf6ff', '#ff4fa3', '#ffe96b', '#b87cff'][i % 4];
    for (let wy = by + 5; wy < MTN_H - 6; wy += 5) {
      for (let wx = bx + 2; wx < bx + bw - 2; wx += 4) {
        if (hash2(wx, wy, 404) > 0.56) wrapRect(mCtx, wx, wy, 2, 2, winCol);
      }
    }
  }

  // Midground: High-detail glowing neon downtown + suspension bridge span
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  // Glowing suspension bridge silhouette across the bay gap (x = 580..820)
  const bL = 620;
  const bR = 780;
  for (const tx of [bL, bR]) {
    wrapRect(hCtx, tx - 3, 18, 6, HILL_H - 18, '#1a1242');
    wrapRect(hCtx, tx - 3, 18, 1, HILL_H - 18, '#2cf6ff');
    wrapRect(hCtx, tx + 2, 18, 1, HILL_H - 18, '#ff2a85');
    wrapRect(hCtx, tx - 5, 34, 10, 2, '#2cf6ff');
    wrapRect(hCtx, tx - 5, 54, 10, 2, '#ff2a85');
  }
  for (let x = bL - 50; x <= bR + 50; x += 2) {
    let cy: number;
    if (x < bL) {
      const u = (bL - x) / 50;
      cy = 22 + u * u * 52;
    } else if (x > bR) {
      const u = (x - bR) / 50;
      cy = 22 + u * u * 52;
    } else {
      const u = (x - (bL + bR) / 2) / ((bR - bL) / 2);
      cy = 62 - u * u * 40;
    }
    wrapRect(hCtx, x, cy, 2, 2, '#ff4fa3');
    if (x % 8 === 0) wrapRect(hCtx, x, cy + 2, 1, Math.max(0, 74 - cy), 'rgba(44, 246, 255, 0.45)');
  }
  wrapRect(hCtx, bL - 54, 74, bR - bL + 108, 3, '#2cf6ff');

  // Foreground neon skyscrapers
  for (let i = 0; i < 24; i++) {
    const bx = Math.round((i / 24) * W + ((i * 19) % 13));
    if (bx > 575 && bx < 825) continue; // leave bridge vista open!
    const bw = 16 + ((i * 13) % 20);
    const bh = 26 + ((i * 29) % 56);
    const by = HILL_H - bh;
    const neon = i % 3 === 0 ? '#ff2a85' : i % 3 === 1 ? '#2cf6ff' : '#ffe96b';
    wrapRect(hCtx, bx - 1, by - 1, bw + 2, bh + 1, '#050414');
    wrapRect(hCtx, bx, by, bw, bh, '#0d0a29');
    wrapRect(hCtx, bx, by, 1, bh, neon);
    wrapRect(hCtx, bx, by, bw, 2, neon);
    // Rooftop spire / billboard crown
    if (i % 2 === 0) {
      wrapRect(hCtx, bx + 4, by - 6, bw - 8, 6, '#141038');
      wrapRect(hCtx, bx + 4, by - 6, bw - 8, 1, '#ffffff');
    }
    for (let wy = by + 5; wy < HILL_H - 4; wy += 4) {
      const litFloor = hash2(i, wy, 405) > 0.16;
      for (let wx = bx + 3; wx < bx + bw - 3; wx += 4) {
        if (!litFloor || hash2(wx, wy, i + 40) < 0.28) continue;
        wrapRect(hCtx, wx, wy, 2, 2, neon);
      }
    }
  }

  return {
    id: 'neon',
    label: 'NEON METROPOLIS',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      404,
      {
        rim: '#ffe8ff',
        crown: '#ff9ce6',
        mid: '#9f4ce0',
        base: '#2b1b6b',
      },
      'wispy',
    ),
    groundHorizon: '#1c183d',
  };
}

// ============================================================================
// 5. BLOSSOM HILLS — Snow-Capped Mt. Fuji Peak + Emerald Ridges & Sakura Foothills
// ============================================================================

function createBlossomBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(111, 86, MTN_H - 36, 64, 0.66);

  // Far azure-jade mountain range
  const fGrad = mCtx.createLinearGradient(0, MTN_H - 126, 0, MTN_H);
  fGrad.addColorStop(0, '#5a8fd6');
  fGrad.addColorStop(1, '#396ea8');
  fillProfile(mCtx, MTN_H, far, fGrad);

  // Iconic grand snow-capped Mount Fuji-style peak rising cleanly at x = 490
  const fx = 490;
  const fBase = MTN_H - 8;
  const fPeakY = 22;
  const fHalf = 220;
  const fujiPts: Array<[number, number]> = [
    [fx - fHalf, fBase],
    [fx - fHalf * 0.62, fBase - 44],
    [fx - fHalf * 0.28, fBase - 110],
    [fx - 22, fPeakY + 4],
    [fx + 22, fPeakY + 4],
    [fx + fHalf * 0.28, fBase - 110],
    [fx + fHalf * 0.62, fBase - 44],
    [fx + fHalf, fBase],
  ];
  const fujiGrad = mCtx.createLinearGradient(0, fPeakY, 0, fBase);
  fujiGrad.addColorStop(0, '#4f6fc4');
  fujiGrad.addColorStop(0.55, '#3b5ba8');
  fujiGrad.addColorStop(1, '#2a4f8a');
  wrapPoly(mCtx, fujiPts, fujiGrad);
  // Sunlit left face of the volcano
  wrapPoly(
    mCtx,
    [
      [fx - fHalf * 0.9, fBase],
      [fx - fHalf * 0.62, fBase - 44],
      [fx - fHalf * 0.28, fBase - 110],
      [fx - 22, fPeakY + 4],
      [fx + 4, fPeakY + 4],
      [fx - 12, fBase],
    ],
    'rgba(140, 198, 255, 0.36)',
  );
  // Crisp serrated white & blush-pink snowcap
  wrapPoly(
    mCtx,
    [
      [fx - 70, fPeakY + 58],
      [fx - 54, fPeakY + 44],
      [fx - 38, fPeakY + 62],
      [fx - 18, fPeakY + 46],
      [fx + 2, fPeakY + 64],
      [fx + 24, fPeakY + 48],
      [fx + 44, fPeakY + 62],
      [fx + 68, fPeakY + 52],
      [fx + 22, fPeakY + 4],
      [fx - 22, fPeakY + 4],
    ],
    '#fff5fc',
  );
  // Snowcap shadow side
  wrapPoly(
    mCtx,
    [
      [fx + 2, fPeakY + 64],
      [fx + 24, fPeakY + 48],
      [fx + 44, fPeakY + 62],
      [fx + 68, fPeakY + 52],
      [fx + 22, fPeakY + 4],
      [fx + 4, fPeakY + 4],
    ],
    '#c9d8ff',
  );

  // Mid emerald-teal ridges flanking the valley
  const mid = makeRidge(127, 74, MTN_H - 6, 64, 0.65);
  const midGrad = mCtx.createLinearGradient(0, MTN_H - 86, 0, MTN_H);
  midGrad.addColorStop(0, '#2c7e6c');
  midGrad.addColorStop(1, '#1a5a52');
  fillProfile(mCtx, MTN_H, mid, midGrad);
  shadeMountainFacets(mCtx, MTN_H, mid, {
    litColor: '#72ebba',
    litAlpha: 0.42,
    shadowColor: 'rgba(12, 42, 44, 0.3)',
    rimColor: '#b5ffd8',
    facetDepth: 36,
  });

  // Midground: Lush jade hills dotted with vibrant sakura/jacaranda blossom trees
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const hill = makeWave(HILL_H - 22, [
    [3, 14, 0.4],
    [6, 7, 1.9],
  ]);
  const hGrad = hCtx.createLinearGradient(0, HILL_H - 48, 0, HILL_H);
  hGrad.addColorStop(0, '#2a8559');
  hGrad.addColorStop(1, '#18543d');
  fillProfile(hCtx, HILL_H, hill, hGrad);
  for (let x = 0; x < W; x += 2) wrapRect(hCtx, x, hill(x), 2, 2, '#6be89c');

  // Blossom canopy puffs along the foothills
  for (let i = 0; i < 36; i++) {
    const tx = Math.round((i / 36) * W + hash2(i, 2, 505) * 18);
    const ty = hill(tx) + Math.floor(hash2(i, 3, 505) * 12) - 4;
    const isBlossom = hash2(i, 4, 505) < 0.55;
    const r = 5 + Math.floor(hash2(i, 5, 505) * 5);
    const cMain = isBlossom ? '#ff7ac8' : '#1f6e49';
    const cTop = isBlossom ? '#ffc4eb' : '#43b87a';
    wrapRect(hCtx, tx - r, ty - r + 2, r * 2, r, cMain);
    wrapRect(hCtx, tx - r + 2, ty - r, r * 2 - 4, Math.max(2, r - 2), cTop);
  }

  return {
    id: 'blossom',
    label: 'BLOSSOM HILLS',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      505,
      {
        rim: '#ffffff',
        crown: '#fff6fa',
        mid: '#ffd1ea',
        base: '#99b8f0',
      },
      'full',
    ),
    groundHorizon: '#1d6147',
  };
}

// ============================================================================
// 6. DEEP FOREST — Jagged Alpine Sawtooth Peaks + Layered Misty Pine Ridges
// ============================================================================

function createWoodsBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(211, 118, MTN_H - 36, 64, 0.74);
  const mid = makeRidge(223, 94, MTN_H - 12, 64, 0.72);

  // Far towering alpine granite peaks with snowcaps
  const fGrad = mCtx.createLinearGradient(0, MTN_H - 154, 0, MTN_H);
  fGrad.addColorStop(0, '#446d87');
  fGrad.addColorStop(0.6, '#2f576e');
  fGrad.addColorStop(1, '#244757');
  fillProfile(mCtx, MTN_H, far, fGrad);
  shadeMountainFacets(mCtx, MTN_H, far, {
    litColor: '#96d7e6',
    litAlpha: 0.45,
    shadowColor: 'rgba(14, 30, 44, 0.38)',
    snowLine: MTN_H - 102,
    snowLit: '#f2fcff',
    snowShade: '#8ebcd4',
    facetDepth: 68,
  });

  // Misty silver-teal haze band separating the peaks from the forest ridges
  const mist = mCtx.createLinearGradient(0, MTN_H - 72, 0, MTN_H - 20);
  mist.addColorStop(0, 'rgba(155, 220, 212, 0)');
  mist.addColorStop(0.55, 'rgba(155, 220, 212, 0.32)');
  mist.addColorStop(1, 'rgba(155, 220, 212, 0)');
  mCtx.fillStyle = mist;
  mCtx.fillRect(0, MTN_H - 72, W, 52);

  // Mid forested alpine ridge
  const mGrad = mCtx.createLinearGradient(0, MTN_H - 106, 0, MTN_H);
  mGrad.addColorStop(0, '#1c544b');
  mGrad.addColorStop(1, '#103833');
  fillProfile(mCtx, MTN_H, mid, mGrad);
  shadeMountainFacets(mCtx, MTN_H, mid, {
    litColor: '#48a890',
    litAlpha: 0.35,
    shadowColor: 'rgba(6, 22, 20, 0.36)',
    rimColor: 'rgba(130, 220, 198, 0.55)',
    facetDepth: 42,
  });

  // Midground: Layered evergreen pine-ridge silhouettes
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const backWall = makeWave(HILL_H - 34, [
    [3, 12, 0.8],
    [7, 6, 2.1],
  ]);
  fillProfile(hCtx, HILL_H, backWall, '#14473a');
  for (let i = 0; i < 64; i++) {
    const px = Math.round((i / 64) * W + hash2(i, 1, 606) * 10);
    drawTinyPine(hCtx, px, backWall(px) + 4, 14 + Math.floor(hash2(i, 2, 606) * 10), '#113d32', '#266b56');
  }
  const frontWall = makeWave(HILL_H - 16, [
    [4, 9, 2.4],
    [9, 4, 0.5],
  ]);
  fillProfile(hCtx, HILL_H, frontWall, '#0c2e22');
  for (let i = 0; i < 56; i++) {
    const px = Math.round((i / 56) * W + hash2(i, 4, 606) * 12);
    drawTinyPine(hCtx, px, frontWall(px) + 4, 14 + Math.floor(hash2(i, 5, 606) * 11), '#0a261c', '#1c543e');
  }

  return {
    id: 'woods',
    label: 'ALPINE PINE FOREST',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      606,
      {
        rim: '#f5ffff',
        crown: '#d9f2f2',
        mid: '#a6d2d6',
        base: '#5e8fa3',
      },
      'high',
    ),
    groundHorizon: '#0e3a26',
  };
}

// ============================================================================
// 7. LAKES (PATTERDALE / KIRKSTONE) — Craggy Heather & Slate Highland Fells
// ============================================================================

function createLakesBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(307, 102, MTN_H - 40, 64, 0.68);
  const near = makeRidge(317, 114, MTN_H - 8, 48, 0.65);

  // Far blue-slate Lake District fells
  const fGrad = mCtx.createLinearGradient(0, MTN_H - 144, 0, MTN_H);
  fGrad.addColorStop(0, '#6a7aa8');
  fGrad.addColorStop(1, '#4c5b82');
  fillProfile(mCtx, MTN_H, far, fGrad);
  shadeMountainFacets(mCtx, MTN_H, far, {
    litColor: '#c2d4f5',
    litAlpha: 0.4,
    shadowColor: 'rgba(32, 38, 66, 0.34)',
    facetDepth: 56,
  });

  // Dramatic craggy highland fells with heather purple & sunlit moss slopes
  const nGrad = mCtx.createLinearGradient(0, MTN_H - 122, 0, MTN_H);
  nGrad.addColorStop(0, '#5a5f78');
  nGrad.addColorStop(0.45, '#596b54');
  nGrad.addColorStop(1, '#3d573e');
  fillProfile(mCtx, MTN_H, near, nGrad);
  shadeMountainFacets(mCtx, MTN_H, near, {
    litColor: '#b5cc7a',
    litAlpha: 0.5,
    shadowColor: 'rgba(38, 30, 64, 0.42)',
    rimColor: '#e2ebad',
    facetDepth: 66,
  });
  // Silver waterfalls tumbling down three high fell gullies
  for (const wx of [186, 518, 794]) {
    const wy = near(wx) + 14;
    for (let k = 0; k < 44; k += 2) {
      const jitter = Math.round(Math.sin(k * 0.25) * 2);
      wrapRect(mCtx, wx + jitter, wy + k, 2, 2, k % 4 === 0 ? '#ffffff' : '#b8e8ff');
    }
  }

  // Midground: Green fellside pastures, granite crags & dry-stone wall ribbons
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const fell = makeWave(HILL_H - 26, [
    [2, 16, 0.2],
    [5, 8, 1.8],
    [11, 3, 0.9],
  ]);
  const hGrad = hCtx.createLinearGradient(0, HILL_H - 56, 0, HILL_H);
  hGrad.addColorStop(0, '#58784c');
  hGrad.addColorStop(0.55, '#466640');
  hGrad.addColorStop(1, '#355233');
  fillProfile(hCtx, HILL_H, fell, hGrad);
  for (let x = 0; x < W; x += 2) wrapRect(hCtx, x, fell(x), 2, 2, '#9ab86a');
  // Exposed slate crag patches & dry-stone field wall lines
  for (let i = 0; i < 12; i++) {
    const cx = Math.round((i / 12) * W + 24);
    const cy = fell(cx) + 10;
    wrapRect(hCtx, cx, cy, 18, 7, '#6c7382');
    wrapRect(hCtx, cx + 2, cy, 14, 2, '#a3aab8');
  }
  for (let x = 0; x < W; x += 3) {
    wrapRect(hCtx, x, fell(x) + 22, 2, 2, x % 6 === 0 ? '#b0b5be' : '#7a808c');
  }

  return {
    id: 'lakes',
    label: 'HIGHLAND FELLS',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      707,
      {
        rim: '#fffdf7',
        crown: '#e8eff7',
        mid: '#bac8de',
        base: '#6f7fa3',
      },
      'dramatic',
    ),
    groundHorizon: '#3f6b3a',
  };
}

// ============================================================================
// 8. CYPRESS RIDGE / CANYON — Tuscan / Sierra Terraced Ridges & Cypress Spires
// ============================================================================

function createCanyonBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(401, 88, MTN_H - 42, 64, 0.66);
  const mid = makeRidge(419, 108, MTN_H - 12, 48, 0.68);

  fillProfile(mCtx, MTN_H, far, '#6d75b0');
  const mGrad = mCtx.createLinearGradient(0, MTN_H - 120, 0, MTN_H);
  mGrad.addColorStop(0, '#826b5c');
  mGrad.addColorStop(0.55, '#59594c');
  mGrad.addColorStop(1, '#2d4f44');
  fillProfile(mCtx, MTN_H, mid, mGrad);
  shadeMountainFacets(mCtx, MTN_H, mid, {
    litColor: '#f5be78',
    litAlpha: 0.56,
    shadowColor: 'rgba(26, 28, 56, 0.42)',
    rimColor: '#ffe0a3',
    facetDepth: 62,
  });

  // Midground: Sun-drenched canyon hills studded with slender Mediterranean cypress silhouettes
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const hills = makeWave(HILL_H - 24, [
    [3, 16, 1.5],
    [6, 7, 0.3],
  ]);
  const hGrad = hCtx.createLinearGradient(0, HILL_H - 52, 0, HILL_H);
  hGrad.addColorStop(0, '#2a6b54');
  hGrad.addColorStop(1, '#143d33');
  fillProfile(hCtx, HILL_H, hills, hGrad);
  for (let x = 0; x < W; x += 2) wrapRect(hCtx, x, hills(x), 2, 2, '#6ec488');
  for (let i = 0; i < 38; i++) {
    const cx = Math.round((i / 38) * W + hash2(i, 2, 808) * 16);
    drawTinyCypress(hCtx, cx, hills(cx) + 2, 12 + Math.floor(hash2(i, 3, 808) * 11), '#0e2e26', '#336b55');
  }

  return {
    id: 'canyon',
    label: 'CYPRESS RIDGE',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      808,
      {
        rim: '#fffdf2',
        crown: '#ffefcf',
        mid: '#f2be99',
        base: '#8a8cc4',
      },
      'full',
    ),
    groundHorizon: '#144a3f',
  };
}

// ============================================================================
// 9. AUTUMN ROADS — Violet-Blue Distant Peaks + Crimson, Amber & Gold Forest Hills
// ============================================================================

function createAutumnBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(503, 108, MTN_H - 42, 64, 0.68);
  const mid = makeRidge(521, 86, MTN_H - 8, 64, 0.64);

  // Majestic purple-cobalt distant range with golden sunlit slopes
  const fGrad = mCtx.createLinearGradient(0, MTN_H - 150, 0, MTN_H);
  fGrad.addColorStop(0, '#6256a6');
  fGrad.addColorStop(1, '#463b7d');
  fillProfile(mCtx, MTN_H, far, fGrad);
  shadeMountainFacets(mCtx, MTN_H, far, {
    litColor: '#ffb578',
    litAlpha: 0.52,
    shadowColor: 'rgba(30, 18, 62, 0.36)',
    snowLine: MTN_H - 118,
    snowLit: '#fff4e8',
    snowShade: '#b8a8de',
    facetDepth: 58,
  });

  // Lower mountain slopes ablaze with autumn colours
  const mGrad = mCtx.createLinearGradient(0, MTN_H - 96, 0, MTN_H);
  mGrad.addColorStop(0, '#c44b2c');
  mGrad.addColorStop(0.5, '#9e3b24');
  mGrad.addColorStop(1, '#6e2d1e');
  fillProfile(mCtx, MTN_H, mid, mGrad);
  shadeMountainFacets(mCtx, MTN_H, mid, {
    litColor: '#ffbf3f',
    litAlpha: 0.65,
    shadowColor: 'rgba(54, 16, 26, 0.38)',
    rimColor: '#ffe066',
    facetDepth: 48,
  });

  // Midground: Rolling hills painted in layered maple red, burnt orange, and gold foliage
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const hills = makeWave(HILL_H - 22, [
    [3, 14, 0.9],
    [7, 6, 2.3],
  ]);
  const hGrad = hCtx.createLinearGradient(0, HILL_H - 48, 0, HILL_H);
  hGrad.addColorStop(0, '#b84f22');
  hGrad.addColorStop(0.5, '#8a3a1e');
  hGrad.addColorStop(1, '#5e351e');
  fillProfile(hCtx, HILL_H, hills, hGrad);

  const leafCols = [
    ['#d93829', '#ff7547'],
    ['#e66d1c', '#ffbd38'],
    ['#c98c1e', '#ffe45e'],
    ['#a82834', '#eb5b49'],
  ] as const;
  for (let i = 0; i < 46; i++) {
    const tx = Math.round((i / 46) * W + hash2(i, 1, 909) * 14);
    const ty = hills(tx) + Math.floor(hash2(i, 2, 909) * 14) - 4;
    const r = 6 + Math.floor(hash2(i, 3, 909) * 6);
    const [base, top] = leafCols[i % leafCols.length];
    wrapRect(hCtx, tx - r, ty - r + 2, r * 2, r, base);
    wrapRect(hCtx, tx - r + 2, ty - r, r * 2 - 4, Math.max(2, r - 2), top);
  }

  return {
    id: 'autumn',
    label: 'AUTUMN VALLEY',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      909,
      {
        rim: '#fffef0',
        crown: '#ffe8bf',
        mid: '#ffa878',
        base: '#8c69a8',
      },
      'full',
    ),
    groundHorizon: '#5a4526',
  };
}

// ============================================================================
// 10. ANCIENT RUINS — Cliff-Top Acropolis Temples + Roman Aqueduct Arches
// ============================================================================

function createRuinsBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);
  const far = makeRidge(601, 92, MTN_H - 40, 64, 0.68);
  const mesa = makeRidge(613, 96, MTN_H - 12, 48, 0.62);

  fillProfile(mCtx, MTN_H, far, '#6985a8');
  shadeMountainFacets(mCtx, MTN_H, far, {
    litColor: '#c9d9eb',
    litAlpha: 0.42,
    shadowColor: 'rgba(34, 48, 76, 0.3)',
    facetDepth: 48,
  });

  // Warm sun-baked limestone acropolis ridges
  const mGrad = mCtx.createLinearGradient(0, MTN_H - 112, 0, MTN_H);
  mGrad.addColorStop(0, '#c4b189');
  mGrad.addColorStop(0.55, '#968766');
  mGrad.addColorStop(1, '#5e6642');
  fillProfile(mCtx, MTN_H, mesa, mGrad);
  shadeMountainFacets(mCtx, MTN_H, mesa, {
    litColor: '#fff0c7',
    litAlpha: 0.55,
    shadowColor: 'rgba(44, 42, 48, 0.38)',
    rimColor: '#fff6d9',
    facetDepth: 56,
  });

  // Distant Parthenon-style temple silhouette crowning a ridge peak
  const acropX = 284;
  const acropY = mesa(acropX) + 4;
  wrapRect(mCtx, acropX - 34, acropY - 4, 68, 8, '#a69676');
  wrapRect(mCtx, acropX - 28, acropY - 22, 56, 3, '#e8dcc0');
  wrapPoly(
    mCtx,
    [
      [acropX - 30, acropY - 22],
      [acropX, acropY - 32],
      [acropX + 30, acropY - 22],
    ],
    '#f5ebd3',
  );
  for (let c = -24; c <= 24; c += 8) {
    wrapRect(mCtx, acropX + c - 1, acropY - 19, 3, 15, '#e8dcc0');
  }

  // Midground: Olive foothills + iconic multi-arch Roman aqueduct spanning the valley
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const hills = makeWave(HILL_H - 22, [
    [2, 13, 2.0],
    [6, 6, 0.4],
  ]);
  fillProfile(hCtx, HILL_H, hills, '#4c5934');
  for (let x = 0; x < W; x += 2) wrapRect(hCtx, x, hills(x), 2, 2, '#8b9c56');

  // Distant stone aqueduct with arched bays (x = 460..760)
  const aqTop = HILL_H - 54;
  wrapRect(hCtx, 460, aqTop, 300, 7, '#d9cca8');
  wrapRect(hCtx, 460, aqTop, 300, 2, '#fff5db');
  for (let ax = 466; ax < 754; ax += 24) {
    // Pier
    wrapRect(hCtx, ax, aqTop + 7, 7, HILL_H - aqTop - 7, '#b5a682');
    wrapRect(hCtx, ax, aqTop + 7, 2, HILL_H - aqTop - 7, '#ede2c2');
    // Arch spandrels
    wrapRect(hCtx, ax + 7, aqTop + 7, 17, 4, '#c7b893');
    wrapRect(hCtx, ax + 7, aqTop + 11, 4, 4, '#b5a682');
    wrapRect(hCtx, ax + 20, aqTop + 11, 4, 4, '#9c8e6d');
  }
  for (let i = 0; i < 20; i++) {
    const cx = Math.round((i / 20) * W + hash2(i, 3, 1010) * 28);
    if (cx > 450 && cx < 770) continue;
    drawTinyCypress(hCtx, cx, hills(cx) + 2, 11 + Math.floor(hash2(i, 4, 1010) * 8), '#2c3d22', '#526b39');
  }

  return {
    id: 'ruins',
    label: 'ANCIENT ACROPOLIS',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1010,
      {
        rim: '#ffffff',
        crown: '#fff6e0',
        mid: '#f0cfa8',
        base: '#8fa4c9',
      },
      'high',
    ),
    groundHorizon: '#5f6b3a',
  };
}

// ============================================================================
// 11. EGYPT (VALLEY OF KINGS) — Colossal Giza Great Pyramids & Golden Dunes
// ============================================================================

function createEgyptBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Far Saharan limestone plateau escarpment
  const plateau = makeWave(MTN_H - 36, [
    [2, 14, 0.5],
    [5, 6, 1.7],
  ]);
  const pGrad = mCtx.createLinearGradient(0, MTN_H - 60, 0, MTN_H);
  pGrad.addColorStop(0, '#d99a5e');
  pGrad.addColorStop(1, '#b37444');
  fillProfile(mCtx, MTN_H, plateau, pGrad);

  // Colossal Great Pyramids of Giza (classic crisp sunlit gold & deep magenta-ochre shadow faces!)
  const pyramids: Array<[cx: number, halfW: number, h: number, ridgeShift: number, cap: boolean]> = [
    [210, 128, 122, 26, true],
    [390, 158, 152, 34, true], // Khufu centerpiece
    [560, 104, 98, 22, false],
    [790, 118, 110, 24, true],
  ];
  for (const [cx, hw, h, shift, hasCap] of pyramids) {
    const base = MTN_H - 6;
    const peakY = base - h;
    // Sunlit left face
    const litGrad = mCtx.createLinearGradient(cx - hw, peakY, cx + shift, base);
    litGrad.addColorStop(0, '#ffe394');
    litGrad.addColorStop(0.5, '#f0b85b');
    litGrad.addColorStop(1, '#cf8d3c');
    wrapPoly(
      mCtx,
      [
        [cx - hw, base],
        [cx, peakY],
        [cx + shift, base],
      ],
      litGrad,
    );
    // Deep warm-violet shadowed right face
    const shGrad = mCtx.createLinearGradient(cx, peakY, cx + hw, base);
    shGrad.addColorStop(0, '#9c5246');
    shGrad.addColorStop(0.6, '#753944');
    shGrad.addColorStop(1, '#54273c');
    wrapPoly(
      mCtx,
      [
        [cx, peakY],
        [cx + hw, base],
        [cx + shift, base],
      ],
      shGrad,
    );
    // Subtle masonry course striations
    for (let y = peakY + 14; y < base - 4; y += 9) {
      const frac = (y - peakY) / h;
      const lx = cx - hw * frac;
      const mx = cx + shift * frac;
      wrapRect(mCtx, lx + 2, y, Math.max(2, mx - lx - 2), 1, 'rgba(130, 70, 25, 0.25)');
    }
    // Gleaming golden capstone
    if (hasCap) {
      const capH = Math.round(h * 0.16);
      const frac = capH / h;
      wrapPoly(
        mCtx,
        [
          [cx - hw * frac, peakY + capH],
          [cx, peakY],
          [cx + shift * frac, peakY + capH],
        ],
        '#fff9c4',
      );
      wrapPoly(
        mCtx,
        [
          [cx, peakY],
          [cx + hw * frac, peakY + capH],
          [cx + shift * frac, peakY + capH],
        ],
        '#e8b44c',
      );
    }
  }

  // Midground: Sweeping golden Saharan dunes with crisp lit/shaded crests & distant oasis palms
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const backDune = makeWave(HILL_H - 34, [
    [2, 16, 1.3],
    [4, 7, 0.2],
  ]);
  fillProfile(hCtx, HILL_H, backDune, '#d99345');
  for (let x = 0; x < W; x += 2) {
    const y = backDune(x);
    if (backDune(x + 2) < y) wrapRect(hCtx, x, y, 2, 16, '#ffd27a');
    else wrapRect(hCtx, x, y, 2, 18, '#a65c33');
  }

  const frontDune = makeWave(HILL_H - 18, [
    [3, 12, 2.7],
    [5, 5, 1.0],
  ]);
  const dGrad = hCtx.createLinearGradient(0, HILL_H - 36, 0, HILL_H);
  dGrad.addColorStop(0, '#edb258');
  dGrad.addColorStop(1, '#cc893b');
  fillProfile(hCtx, HILL_H, frontDune, dGrad);
  for (let x = 0; x < W; x += 2) {
    const y = frontDune(x);
    wrapRect(hCtx, x, y, 2, 2, '#fff0b3');
    if (frontDune(x + 2) > y) wrapRect(hCtx, x, y + 2, 2, 12, 'rgba(128, 56, 36, 0.35)');
  }
  // Small oasis date palm clusters in two dune hollows
  for (const ox of [120, 134, 146, 650, 666, 678]) {
    drawTinyPalm(hCtx, ox, frontDune(ox) + 2, 11 + (ox % 5), ox % 2 === 0 ? 1 : -1, '#3b4a26');
  }

  return {
    id: 'egypt',
    label: 'VALLEY OF KINGS',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1111,
      {
        rim: '#fffef2',
        crown: '#fff0bd',
        mid: '#ffbd7a',
        base: '#c9786b',
      },
      'wispy',
    ),
    groundHorizon: '#e2ad62',
  };
}

// ============================================================================
// 12. DESERT HIGHWAY — Monument Valley Red-Rock Buttes, Cathedral Mesas & Canyons
// ============================================================================

function createDesertBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Far lavender-terracotta desert mountain ridge
  const far = makeRidge(701, 68, MTN_H - 42, 64, 0.62);
  fillProfile(mCtx, MTN_H, far, '#a6647a');

  // Iconic Monument Valley flat-topped red-rock mesas & spires!
  const mesas: Array<{ x: number; topW: number; baseW: number; h: number; spire?: boolean }> = [
    { x: 115, topW: 84, baseW: 152, h: 116 },
    { x: 255, topW: 22, baseW: 62, h: 128, spire: true },
    { x: 390, topW: 118, baseW: 204, h: 98 },
    { x: 560, topW: 32, baseW: 78, h: 138, spire: true },
    { x: 640, topW: 64, baseW: 122, h: 108 },
    { x: 830, topW: 110, baseW: 196, h: 122 },
  ];
  for (const m of mesas) {
    const base = MTN_H - 6;
    const topY = base - m.h;
    const cliffY = topY + Math.round(m.h * 0.44);
    const tl = m.x - m.topW / 2;
    const tr = m.x + m.topW / 2;
    const cl = tl - (m.spire ? 4 : 10);
    const cr = tr + (m.spire ? 4 : 10);
    const bl = m.x - m.baseW / 2;
    const br = m.x + m.baseW / 2;

    const grad = mCtx.createLinearGradient(0, topY, 0, base);
    grad.addColorStop(0, '#e35d3b');
    grad.addColorStop(0.45, '#c44530');
    grad.addColorStop(1, '#8c3735');
    wrapPoly(
      mCtx,
      [
        [bl, base],
        [cl, cliffY],
        [tl, topY],
        [tr, topY],
        [cr, cliffY],
        [br, base],
      ],
      grad,
    );
    // Sunlit vermilion-gold left cliff face
    wrapPoly(
      mCtx,
      [
        [bl, base],
        [cl, cliffY],
        [tl, topY],
        [m.x + m.topW * 0.05, topY],
        [m.x + m.topW * 0.08, cliffY],
        [m.x - m.baseW * 0.02, base],
      ],
      '#ff8e47',
    );
    // Deep violet-purple shadowed right face
    wrapPoly(
      mCtx,
      [
        [m.x + m.topW * 0.14, topY],
        [tr, topY],
        [cr, cliffY],
        [br, base],
        [m.x + m.baseW * 0.06, base],
      ],
      'rgba(68, 22, 58, 0.52)',
    );
    // Horizontal sandstone strata bands
    for (let y = topY + 6; y < cliffY + 12; y += 8) {
      wrapRect(mCtx, tl - 4, y, m.topW + 8, 2, 'rgba(255, 206, 130, 0.3)');
    }
    // Crisp sunlit mesa cap rim
    wrapRect(mCtx, tl, topY, m.topW, 2, '#ffd68a');
  }

  // Midground: Terracotta badlands + sparse distant saguaro silhouettes
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const badlands = makeWave(HILL_H - 20, [
    [3, 12, 0.7],
    [7, 6, 2.1],
    [13, 3, 1.3],
  ]);
  const bGrad = hCtx.createLinearGradient(0, HILL_H - 44, 0, HILL_H);
  bGrad.addColorStop(0, '#c76136');
  bGrad.addColorStop(1, '#99472c');
  fillProfile(hCtx, HILL_H, badlands, bGrad);
  for (let x = 0; x < W; x += 2) {
    const y = badlands(x);
    wrapRect(hCtx, x, y, 2, 2, '#ffae63');
    if (badlands(x + 2) > y) wrapRect(hCtx, x, y + 2, 2, 12, 'rgba(72, 22, 48, 0.35)');
  }
  // Tiny distant saguaro silhouettes on the ridge
  for (let i = 0; i < 12; i++) {
    const sx = Math.round((i / 12) * W + hash2(i, 4, 1212) * 44);
    const sy = badlands(sx) + 2;
    wrapRect(hCtx, sx, sy - 11, 2, 12, '#3d2129');
    wrapRect(hCtx, sx - 3, sy - 8, 3, 2, '#3d2129');
    wrapRect(hCtx, sx - 3, sy - 10, 2, 3, '#3d2129');
    wrapRect(hCtx, sx + 2, sy - 6, 3, 2, '#3d2129');
    wrapRect(hCtx, sx + 3, sy - 9, 2, 4, '#3d2129');
  }

  return {
    id: 'desert',
    label: 'MONUMENT DESERT',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1212,
      {
        rim: '#fffef2',
        crown: '#ffebbf',
        mid: '#ffab78',
        base: '#ad5e75',
      },
      'wispy',
    ),
    groundHorizon: '#d79a55',
  };
}

// ============================================================================
// 13. ALPINE SNOW PASS — Jagged Matterhorn Glaciers, Snow Peaks & Frosted Pines
// ============================================================================

function createAlpineBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Far high-altitude glacier range (crisp icy lavender-sapphire with bright snow peaks)
  const far = makeRidge(1301, 128, MTN_H - 22, 64, 0.72);
  const farGrad = mCtx.createLinearGradient(0, MTN_H - 150, 0, MTN_H);
  farGrad.addColorStop(0, '#eef7ff');
  farGrad.addColorStop(0.35, '#9ec4f0');
  farGrad.addColorStop(0.75, '#597ec2');
  farGrad.addColorStop(1, '#3b5998');
  fillProfile(mCtx, MTN_H, far, farGrad);
  shadeMountainFacets(mCtx, MTN_H, far, {
    litColor: '#ffffff',
    litAlpha: 0.72,
    shadowColor: 'rgba(34, 62, 132, 0.42)',
    rimColor: '#ffffff',
    snowLine: MTN_H - 64,
    snowLit: '#ffffff',
    snowShade: '#b8d8f8',
    facetDepth: 84,
  });

  // Dramatic nearer Matterhorn-style crystalline peaks with alpenglow sunlit faces
  const near = makeRidge(1319, 98, MTN_H - 14, 48, 0.74);
  const nearGrad = mCtx.createLinearGradient(0, MTN_H - 116, 0, MTN_H);
  nearGrad.addColorStop(0, '#ffffff');
  nearGrad.addColorStop(0.32, '#cce5ff');
  nearGrad.addColorStop(0.7, '#4f73b0');
  nearGrad.addColorStop(1, '#2b437a');
  fillProfile(mCtx, MTN_H, near, nearGrad);
  shadeMountainFacets(mCtx, MTN_H, near, {
    litColor: '#fff0f5',
    litAlpha: 0.65,
    shadowColor: 'rgba(22, 42, 98, 0.55)',
    rimColor: '#ffe8f2',
    snowLine: MTN_H - 42,
    snowLit: '#ffffff',
    snowShade: '#9cc2eb',
    facetDepth: 72,
  });

  // Midground: snow-blanketed foothills dotted with frosted evergreen spires & warm chalet lights
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const ridge = makeWave(HILL_H - 22, [
    [2, 15, 0.4],
    [5, 8, 1.8],
    [11, 4, 2.7],
  ]);
  const hGrad = hCtx.createLinearGradient(0, HILL_H - 48, 0, HILL_H);
  hGrad.addColorStop(0, '#e8f4ff');
  hGrad.addColorStop(0.55, '#bdd6f0');
  hGrad.addColorStop(1, '#98b8de');
  fillProfile(hCtx, HILL_H, ridge, hGrad);
  for (let x = 0; x < W; x += 2) {
    const y = ridge(x);
    wrapRect(hCtx, x, y, 2, 2, '#ffffff');
    if (ridge(x + 2) > y) wrapRect(hCtx, x, y + 2, 2, 12, 'rgba(64, 102, 156, 0.3)');
  }
  // Frosted pine silhouettes & cozy distant village lights
  for (let i = 0; i < 42; i++) {
    const px = Math.round((i / 42) * W + hash2(i, 3, 1313) * 16);
    const py = ridge(px) + 2;
    drawTinyCypress(hCtx, px, py, 9 + Math.floor(hash2(i, 7, 1313) * 8), '#264f4e', '#e8f6ff');
  }
  for (let i = 0; i < 10; i++) {
    const vx = Math.round((i / 10) * W + hash2(i, 11, 1313) * 40);
    const vy = ridge(vx) + 5;
    wrapRect(hCtx, vx, vy, 3, 2, '#ffe182');
    wrapRect(hCtx, vx + 5, vy + 1, 2, 2, '#ffbe59');
  }

  return {
    id: 'alpine',
    label: 'ALPINE SNOW PASS',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1313,
      {
        rim: '#ffffff',
        crown: '#f0f8ff',
        mid: '#c4defa',
        base: '#7c9dd4',
      },
      'high',
    ),
    groundHorizon: '#d6e8f7',
  };
}

// ============================================================================
// 14. VOLCANIC SURF ATOLL — Smoking Tropical Volcano Caldera & Turquoise Lagoon
// ============================================================================

function createVolcanicBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Far misty Pacific atoll islands
  const far = makeRidge(1401, 56, MTN_H - 26, 64, 0.64);
  fillProfile(mCtx, MTN_H, far, '#5a3d78');

  // Dramatic volcanic peak cones with warm sunset glow & soft rising caldera steam plume!
  const cones: Array<{ x: number; baseW: number; h: number; craterW: number; active?: boolean }> = [
    { x: 245, baseW: 260, h: 132, craterW: 36, active: true },
    { x: 650, baseW: 210, h: 98, craterW: 26 },
    { x: 860, baseW: 170, h: 78, craterW: 18 },
  ];
  for (const c of cones) {
    const base = MTN_H - 12;
    const topY = base - c.h;
    const bl = c.x - c.baseW / 2;
    const br = c.x + c.baseW / 2;
    const tl = c.x - c.craterW / 2;
    const tr = c.x + c.craterW / 2;

    if (c.active) {
      // Soft glowing coral-gold volcanic steam & sunset ash plume drifting from the caldera
      for (let k = 0; k < 7; k++) {
        const px = c.x + k * 15 - 6;
        const py = topY - 8 - k * 7;
        const r = 14 + k * 5;
        const g = mCtx.createRadialGradient(px, py, 2, px, py, r);
        g.addColorStop(0, k < 2 ? 'rgba(255, 168, 96, 0.55)' : 'rgba(255, 198, 178, 0.34)');
        g.addColorStop(1, 'rgba(130, 62, 118, 0)');
        mCtx.fillStyle = g;
        mCtx.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }

    const grad = mCtx.createLinearGradient(0, topY, 0, base);
    grad.addColorStop(0, '#592c54');
    grad.addColorStop(0.5, '#3b2042');
    grad.addColorStop(1, '#221533');
    wrapPoly(
      mCtx,
      [
        [bl, base],
        [c.x - c.baseW * 0.22, topY + c.h * 0.42],
        [tl, topY],
        [tr, topY],
        [c.x + c.baseW * 0.22, topY + c.h * 0.42],
        [br, base],
      ],
      grad,
    );
    // Warm golden-coral sunlit left volcanic flank
    wrapPoly(
      mCtx,
      [
        [bl, base],
        [c.x - c.baseW * 0.22, topY + c.h * 0.42],
        [tl, topY],
        [c.x, topY + 3],
        [c.x - c.baseW * 0.04, base],
      ],
      'rgba(255, 118, 72, 0.42)',
    );
    // Glowing fiery lava rim on the active caldera
    if (c.active) {
      wrapRect(mCtx, tl + 3, topY, c.craterW - 6, 3, '#ff9c42');
      wrapRect(mCtx, tl + 7, topY - 1, c.craterW - 14, 2, '#fff099');
    }
  }

  // Sparkling turquoise Pacific lagoon strip along the very bottom of the mountains layer
  const seaGrad = mCtx.createLinearGradient(0, MTN_H - 14, 0, MTN_H);
  seaGrad.addColorStop(0, '#10c8d4');
  seaGrad.addColorStop(1, '#0b93b0');
  mCtx.fillStyle = seaGrad;
  mCtx.fillRect(0, MTN_H - 14, W, 14);
  for (let i = 0; i < 36; i++) {
    const gx = Math.round(hash2(i, 1, 1414) * W);
    const gy = MTN_H - 12 + Math.floor(hash2(i, 2, 1414) * 10);
    wrapRect(mCtx, gx, gy, 10 + Math.floor(hash2(i, 3, 1414) * 18), 1, 'rgba(255, 245, 200, 0.55)');
  }

  // Midground: dark basalt reef headlands with lush volcanic palms
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const headland = makeWave(HILL_H - 18, [
    [2, 14, 1.1],
    [5, 7, 0.3],
    [9, 4, 2.2],
  ]);
  const hGrad = hCtx.createLinearGradient(0, HILL_H - 42, 0, HILL_H);
  hGrad.addColorStop(0, '#2e453b');
  hGrad.addColorStop(0.5, '#262b38');
  hGrad.addColorStop(1, '#1a1b26');
  fillProfile(hCtx, HILL_H, headland, hGrad);
  for (let x = 0; x < W; x += 2) {
    wrapRect(hCtx, x, headland(x), 2, 2, '#ff9e5e');
  }
  for (let i = 0; i < 20; i++) {
    const px = Math.round((i / 20) * W + hash2(i, 5, 1414) * 24);
    const py = headland(px) + 2;
    drawTinyPalm(hCtx, px, py, 11 + Math.floor(hash2(i, 8, 1414) * 6), hash2(i, 9, 1414) > 0.5 ? 1 : -1, '#162420');
  }

  return {
    id: 'volcanic',
    label: 'VOLCANIC ATOLL',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1414,
      {
        rim: '#fffdf2',
        crown: '#ffe3b3',
        mid: '#ff8e7a',
        base: '#7a356e',
      },
      'dramatic',
    ),
    groundHorizon: '#a48664',
  };
}

// ============================================================================
// 15. NEON BAY CAUSEWAY — Open Bay Water Horizon & Distant Glowing Skyline
// ============================================================================

function createCausewayBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Wide open Biscayne Bay horizon with a distant glowing 80s neon downtown across the water
  const waterY = MTN_H - 34;
  const buildings: Array<[x: number, w: number, h: number, accent: string]> = [
    [60, 20, 48, '#2cf6ff'],
    [86, 26, 76, '#ff2a85'],
    [118, 18, 60, '#ffe96b'],
    [142, 28, 92, '#2cf6ff'],
    [176, 22, 64, '#ff68c4'],
    [206, 16, 44, '#2cf6ff'],
    [430, 22, 54, '#ff2a85'],
    [458, 30, 88, '#2cf6ff'],
    [494, 24, 104, '#ff2a85'],
    [524, 26, 74, '#ffe96b'],
    [556, 20, 56, '#2cf6ff'],
    [780, 24, 62, '#ff68c4'],
    [810, 28, 82, '#2cf6ff'],
    [844, 20, 52, '#ff2a85'],
  ];
  for (const [bx, bw, bh, accent] of buildings) {
    const by = waterY - bh;
    const grad = mCtx.createLinearGradient(0, by, 0, waterY);
    grad.addColorStop(0, '#2c185e');
    grad.addColorStop(1, '#120a33');
    mCtx.fillStyle = grad;
    wrapRect(mCtx, bx, by, bw, bh, '#1d1045');
    wrapRect(mCtx, bx, by, bw, 2, accent);
    wrapRect(mCtx, bx + 2, by, 2, bh, 'rgba(44, 246, 255, 0.28)');
    // Tiny lit neon window bands
    for (let wy = by + 7; wy < waterY - 6; wy += 7) {
      if (hash2(bx, wy, 1515) > 0.3) {
        wrapRect(mCtx, bx + 4, wy, bw - 8, 2, hash2(wy, bx, 1515) > 0.5 ? accent : '#ffe694');
      }
    }
    // Shimmering vertical neon reflection down across the bay water
    for (let ry = 0; ry < 26; ry += 3) {
      const fade = 1 - ry / 26;
      mCtx.globalAlpha = 0.34 * fade;
      wrapRect(mCtx, bx + 2 + Math.sin(ry) * 2, waterY + 3 + ry, bw - 4, 2, accent);
    }
    mCtx.globalAlpha = 1;
  }

  // Bay water band with shimmering cyan/magenta horizon reflections
  const bayGrad = mCtx.createLinearGradient(0, waterY, 0, MTN_H);
  bayGrad.addColorStop(0, '#1c3e78');
  bayGrad.addColorStop(0.5, '#122959');
  bayGrad.addColorStop(1, '#0b1b3d');
  mCtx.fillStyle = bayGrad;
  mCtx.fillRect(0, waterY, W, MTN_H - waterY);
  mCtx.fillStyle = 'rgba(44, 246, 255, 0.45)';
  mCtx.fillRect(0, waterY, W, 2);
  for (let i = 0; i < 45; i++) {
    const sx = Math.round(hash2(i, 4, 1515) * W);
    const sy = waterY + 4 + Math.floor(hash2(i, 6, 1515) * 26);
    wrapRect(
      mCtx,
      sx,
      sy,
      8 + Math.floor(hash2(i, 8, 1515) * 20),
      1,
      i % 3 === 0 ? 'rgba(255, 74, 168, 0.5)' : 'rgba(78, 246, 255, 0.55)',
    );
  }

  // Midground: sleek low causeway bridge seawall & distant navigation beacons
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const seawall = makeWave(HILL_H - 12, [
    [2, 5, 0.2],
    [6, 2, 1.4],
  ]);
  fillProfile(hCtx, HILL_H, seawall, '#16284a');
  for (let x = 0; x < W; x += 48) {
    const y = seawall(x);
    wrapRect(hCtx, x, y - 5, 2, 6, '#2cf6ff');
    wrapRect(hCtx, x - 1, y - 7, 4, 2, '#ff5ab8');
  }

  return {
    id: 'causeway',
    label: 'NEON BAY CAUSEWAY',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1515,
      {
        rim: '#ffe8ff',
        crown: '#ff9ce6',
        mid: '#7e3eb8',
        base: '#281459',
      },
      'wispy',
    ),
    groundHorizon: '#163f57',
  };
}

// ============================================================================
// 16. MOJAVE NEON STRIP — Starlit Desert Mesas & Distant Retro Vegas Glow
// ============================================================================

function createMojaveBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Far dark violet-plum desert range
  const far = makeRidge(1601, 74, MTN_H - 36, 64, 0.64);
  fillProfile(mCtx, MTN_H, far, '#3c1c59');

  // Distant glowing Vegas/Mojave oasis horizon light-dome!
  for (const [gx, r, col] of [
    [220, 140, 'rgba(255, 62, 168, 0.34)'],
    [520, 180, 'rgba(255, 194, 72, 0.30)'],
    [780, 130, 'rgba(44, 246, 255, 0.28)'],
  ] as const) {
    const g = mCtx.createRadialGradient(gx, MTN_H - 12, 8, gx, MTN_H - 12, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    mCtx.fillStyle = g;
    mCtx.fillRect(gx - r, MTN_H - 12 - r, r * 2, r);
  }

  // Silhoutted twilight mesas & glittering distant neon Vegas resort skyline
  const skyline: Array<[x: number, w: number, h: number, accent: string]> = [
    [165, 22, 58, '#ff2a85'],
    [194, 28, 76, '#ffe96b'],
    [228, 18, 48, '#2cf6ff'],
    [455, 26, 66, '#ff68c4'],
    [488, 34, 92, '#ffe96b'],
    [528, 22, 60, '#2cf6ff'],
    [556, 20, 50, '#ff2a85'],
    [740, 24, 62, '#2cf6ff'],
    [770, 28, 74, '#ff2a85'],
  ];
  for (const [bx, bw, bh, accent] of skyline) {
    const by = MTN_H - 14 - bh;
    wrapRect(mCtx, bx, by, bw, bh + 14, '#1b0d38');
    wrapRect(mCtx, bx, by, bw, 2, accent);
    for (let wy = by + 7; wy < MTN_H - 18; wy += 6) {
      if (hash2(bx, wy, 1616) > 0.25) {
        wrapRect(mCtx, bx + 4, wy, bw - 8, 2, hash2(wy, bx, 1616) > 0.45 ? accent : '#fff2a6');
      }
    }
  }

  // Midground: dark Mojave scrub ridge dotted with glowing neon oasis pylons
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const ridge = makeWave(HILL_H - 18, [
    [2, 10, 0.5],
    [6, 5, 1.9],
  ]);
  fillProfile(hCtx, HILL_H, ridge, '#2b163d');
  for (let x = 0; x < W; x += 2) {
    wrapRect(hCtx, x, ridge(x), 2, 2, '#ff6ec4');
  }
  for (let i = 0; i < 16; i++) {
    const px = Math.round((i / 16) * W + hash2(i, 3, 1616) * 28);
    const py = ridge(px) + 2;
    wrapRect(hCtx, px, py - 9, 2, 10, '#120826');
    wrapRect(hCtx, px - 2, py - 10, 6, 3, i % 2 === 0 ? '#ff2a85' : '#2cf6ff');
  }

  return {
    id: 'mojave',
    label: 'MOJAVE NEON STRIP',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1616,
      {
        rim: '#fff4d6',
        crown: '#ff9ce6',
        mid: '#94309c',
        base: '#2b104f',
      },
      'wispy',
    ),
    groundHorizon: '#70415c',
  };
}

// ============================================================================
// 17. AMALFI CLIFFS — Sunlit Mediterranean Hills, Terracotta Villages & Sea Bay
// ============================================================================

function createAmalfiBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Far sunlit limestone coastal range
  const far = makeRidge(1701, 96, MTN_H - 22, 64, 0.68);
  const farGrad = mCtx.createLinearGradient(0, MTN_H - 120, 0, MTN_H);
  farGrad.addColorStop(0, '#c8d8f5');
  farGrad.addColorStop(0.5, '#7e9bc9');
  farGrad.addColorStop(1, '#5878a8');
  fillProfile(mCtx, MTN_H, far, farGrad);
  shadeMountainFacets(mCtx, MTN_H, far, {
    litColor: '#fff0d4',
    litAlpha: 0.55,
    shadowColor: 'rgba(42, 64, 112, 0.34)',
    rimColor: '#fff5e0',
    facetDepth: 56,
  });

  // Nearer lush olive-green terraced Riviera promontories
  const near = makeRidge(1719, 68, MTN_H - 16, 48, 0.65);
  const nearGrad = mCtx.createLinearGradient(0, MTN_H - 86, 0, MTN_H);
  nearGrad.addColorStop(0, '#6e9c5c');
  nearGrad.addColorStop(0.6, '#487344');
  nearGrad.addColorStop(1, '#2f5233');
  fillProfile(mCtx, MTN_H, near, nearGrad);
  shadeMountainFacets(mCtx, MTN_H, near, {
    litColor: '#d8e89e',
    litAlpha: 0.5,
    shadowColor: 'rgba(26, 52, 38, 0.42)',
    rimColor: '#f5e8ad',
    facetDepth: 46,
  });

  // Tiny sunlit pastel terracotta hillside villages perched along the coastal cliffs!
  for (const vx of [150, 440, 720]) {
    for (let k = 0; k < 5; k++) {
      const bx = vx + k * 12;
      const by = near(bx) + 6 + (k % 2) * 5;
      wrapRect(mCtx, bx, by - 7, 9, 8, k % 2 === 0 ? '#fce3be' : '#f2c18d');
      wrapRect(mCtx, bx - 1, by - 9, 11, 3, '#c75238'); // terracotta clay roof
    }
  }

  // Sparkling azure Mediterranean bay strip
  mCtx.fillStyle = '#149ed9';
  mCtx.fillRect(0, MTN_H - 10, W, 10);
  for (let i = 0; i < 28; i++) {
    wrapRect(mCtx, Math.round(hash2(i, 2, 1717) * W), MTN_H - 8 + (i % 6), 12, 1, 'rgba(255, 250, 215, 0.5)');
  }

  // Midground: olive hills with cypress spires
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  const hills = makeWave(HILL_H - 22, [
    [2, 14, 0.7],
    [5, 7, 2.0],
    [11, 3, 0.9],
  ]);
  const hGrad = hCtx.createLinearGradient(0, HILL_H - 44, 0, HILL_H);
  hGrad.addColorStop(0, '#78a352');
  hGrad.addColorStop(1, '#4c7536');
  fillProfile(hCtx, HILL_H, hills, hGrad);
  for (let i = 0; i < 34; i++) {
    const px = Math.round((i / 34) * W + hash2(i, 6, 1717) * 18);
    drawTinyCypress(hCtx, px, hills(px) + 2, 10 + Math.floor(hash2(i, 9, 1717) * 7), '#21472c', '#82ab5a');
  }

  return {
    id: 'amalfi',
    label: 'AMALFI CLIFFS',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1717,
      {
        rim: '#ffffff',
        crown: '#fff6de',
        mid: '#ffd1a8',
        base: '#9aa7d6',
      },
      'high',
    ),
    groundHorizon: '#8ca65b',
  };
}

// ============================================================================
// 18. MIDNIGHT EXPRESSWAY — Tokyo/Miami Elevated Viaducts & Dense Neon Towers
// ============================================================================

function createExpresswayBackdrop(): BackdropSet {
  const [mCanvas, mCtx] = createCanvas(W, MTN_H);

  // Dense multi-layered midnight metropolitan megacity skyline
  for (let i = 0; i < 36; i++) {
    const bx = Math.round((i / 36) * W);
    const bw = 20 + Math.floor(hash2(i, 1, 1818) * 26);
    const bh = 46 + Math.floor(hash2(i, 2, 1818) * 108);
    const by = MTN_H - bh;
    const isFar = i % 2 === 0;
    wrapRect(mCtx, bx, by, bw, bh, isFar ? '#160d3d' : '#0b0824');
    const accent = i % 3 === 0 ? '#2cf6ff' : i % 3 === 1 ? '#ff2a85' : '#ffb847';
    wrapRect(mCtx, bx, by, bw, 2, accent);
    for (let wy = by + 7; wy < MTN_H - 22; wy += 6) {
      if (hash2(i, wy, 1818) > 0.35) {
        wrapRect(mCtx, bx + 4, wy, bw - 8, 2, hash2(wy, i, 1818) > 0.55 ? accent : '#ffdf85');
      }
    }
  }

  // Sweeping elevated double-deck highway viaduct across the lower skyline with glowing traffic trails!
  const deckY = MTN_H - 26;
  mCtx.fillStyle = '#181833';
  mCtx.fillRect(0, deckY, W, 8);
  mCtx.fillStyle = '#2cf6ff';
  mCtx.fillRect(0, deckY, W, 1);
  mCtx.fillStyle = '#ff2a85';
  mCtx.fillRect(0, deckY + 7, W, 1);
  for (let x = 24; x < W; x += 64) {
    mCtx.fillStyle = '#101024';
    mCtx.fillRect(x, deckY + 8, 10, 20);
    // Warm sodium lamp poles along the upper deck
    mCtx.fillStyle = '#ffd26b';
    mCtx.fillRect(x + 4, deckY - 8, 2, 8);
    mCtx.fillRect(x + 2, deckY - 10, 6, 2);
  }
  // Streaming red/white distant traffic light streaks along the viaduct
  for (let i = 0; i < 24; i++) {
    const tx = Math.round(hash2(i, 5, 1818) * W);
    wrapRect(mCtx, tx, deckY + 3, 14 + (i % 10), 2, i % 2 === 0 ? '#ff427a' : '#fff4c4');
  }

  // Midground: concrete highway soundwall & glowing cyan-amber overpass pylons
  const [hCanvas, hCtx] = createCanvas(W, HILL_H);
  hCtx.fillStyle = '#121229';
  hCtx.fillRect(0, HILL_H - 26, W, 26);
  hCtx.fillStyle = 'rgba(44, 246, 255, 0.55)';
  hCtx.fillRect(0, HILL_H - 26, W, 2);
  hCtx.fillStyle = 'rgba(255, 42, 133, 0.45)';
  hCtx.fillRect(0, HILL_H - 18, W, 2);
  for (let x = 0; x < W; x += 80) {
    wrapRect(hCtx, x, HILL_H - 42, 8, 42, '#1c1d3b');
    wrapRect(hCtx, x + 2, HILL_H - 40, 4, 2, '#ffb847');
  }

  return {
    id: 'expressway',
    label: 'MIDNIGHT EXPRESSWAY',
    mountains: mCanvas,
    hills: hCanvas,
    clouds: createArcadeClouds(
      1818,
      {
        rim: '#d4f2ff',
        crown: '#7d4ec7',
        mid: '#3b1c75',
        base: '#130833',
      },
      'wispy',
    ),
    groundHorizon: '#171530',
  };
}

/** Build all 19 classic 80s/90s arcade course backdrops */
export function buildAllBackdrops(): Record<BackdropId, BackdropSet> {
  const alpine = createAlpineBackdrop();
  return {
    miami: createMiamiBackdrop(),
    beach: createBeachBackdrop(),
    coast: createCoastBackdrop(),
    neon: createNeonBackdrop(),
    expressway: createExpresswayBackdrop(),
    causeway: createCausewayBackdrop(),
    blossom: createBlossomBackdrop(),
    woods: createWoodsBackdrop(),
    lakes: createLakesBackdrop(),
    alpine,
    cliffs: { ...alpine, id: 'cliffs', label: 'CLIFFS' },
    canyon: createCanyonBackdrop(),
    amalfi: createAmalfiBackdrop(),
    autumn: createAutumnBackdrop(),
    ruins: createRuinsBackdrop(),
    egypt: createEgyptBackdrop(),
    desert: createDesertBackdrop(),
    mojave: createMojaveBackdrop(),
    volcanic: createVolcanicBackdrop(),
  };
}
