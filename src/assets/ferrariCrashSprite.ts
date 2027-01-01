import ferrariCrashRollSheetUrl from './ferrariCrashRollSheet.webp';
import ferrariCrashFlipSheetUrl from './ferrariCrashFlipSheet.webp';
import {
  buildPaintLut,
  CAR_CANVAS_WIDTH,
  isCarBodyRedPixel,
  type PlayerCarPaint,
} from './carSprite';

export const CRASH_FLIP_FRAMES = 12;
export const CRASH_SHEET_COLS = 4;
export const CRASH_SHEET_ROWS = 3;
export const CRASH_CANVAS_WIDTH = CAR_CANVAS_WIDTH; // 340 — matches player car sprite width 1:1
export const CRASH_CANVAS_HEIGHT = 240; // extra vertical headroom for full 360° 3D tumble & rear wing

export interface CrashSpriteSet {
  /** Number of 3D rotation frames covering a complete 360° flip */
  count: number;
  width: number;
  height: number;
  /** Sliced Nano Banana 3 3D crash frames */
  frames: HTMLCanvasElement[];
  /** Physical rotation angle in degrees [0..360) for each keyframe (strictly ascending) */
  frameAnglesDeg: readonly number[];
  /** Measured pixel height of each frame's car silhouette (for smooth pitch foreshortening) */
  frameHeights: readonly number[];
  /** Screen-space Y of the car's 3D pivot inside each frame canvas */
  pivotY: number;
  /** Screen-space Y of the tire contact plane at rest (frame 0 level) */
  tirePlaneY: number;
}

export interface CrashFrameSample {
  idx0: number;
  idx1: number;
  /** 0..1 interpolation fraction from idx0 toward idx1 */
  t: number;
  /** Radians to rotate idx0 forward so it matches the exact target angle */
  delta0Rad: number;
  /** Radians to rotate idx1 backward so it matches the exact target angle */
  delta1Rad: number;
}

const PIVOT_Y = 124;

/** Calibrated physical angles & measured heights for the 12-frame Nano Banana 3 sheets */
const ROLL_ANGLES_DEG = [0, 18, 36, 78, 106, 122, 180, 198, 214, 258, 286, 336] as const;
const ROLL_HEIGHTS = [101, 124, 157, 173, 173, 177, 103, 126, 143, 169, 172, 137] as const;
const ROLL_TIRE_Y = 173;

const FLIP_ANGLES_DEG = [0, 22, 50, 78, 96, 162, 195, 228, 260, 286, 315, 340] as const;
const FLIP_HEIGHTS = [113, 132, 169, 211, 230, 157, 180, 219, 230, 229, 214, 169] as const;
const FLIP_TIRE_Y = 180;

/**
 * Finds the two bracketing 3D keyframes for a continuous rotation `spinTurns` (0..N),
 * using each frame's true physical angle so angular velocity is 100% uniform at 60fps.
 */
export function sampleCrashFrames(set: CrashSpriteSet, spinTurns: number): CrashFrameSample {
  const deg = ((((spinTurns % 1) + 1) % 1) * 360);
  const angles = set.frameAnglesDeg;
  const n = angles.length;

  let idx0 = n - 1;
  for (let i = 0; i < n; i++) {
    if (angles[i] <= deg) idx0 = i;
    else break;
  }
  const idx1 = (idx0 + 1) % n;
  const a0 = angles[idx0];
  const a1 = idx1 === 0 ? 360 : angles[idx1];
  const span = Math.max(1, a1 - a0);
  const t = Math.max(0, Math.min(1, (deg - a0) / span));
  const degToRad = Math.PI / 180;
  return {
    idx0,
    idx1,
    t,
    delta0Rad: (deg - a0) * degToRad,
    delta1Rad: (deg - a1) * degToRad,
  };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.decoding = 'async';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Failed to load crash sprite sheet: ${url}`));
    el.src = url;
  });
}

/** Slices a 4×3 (12-frame) transparent Nano Banana 3 crash WebP sprite sheet */
async function sliceCrashSheet(
  url: string,
  frameAnglesDeg: readonly number[],
  frameHeights: readonly number[],
  tirePlaneY: number,
): Promise<CrashSpriteSet> {
  const sheet = await loadImage(url);
  const cellW = sheet.width / CRASH_SHEET_COLS;
  const cellH = sheet.height / CRASH_SHEET_ROWS;
  const frames: HTMLCanvasElement[] = [];

  for (let i = 0; i < CRASH_FLIP_FRAMES; i++) {
    const col = i % CRASH_SHEET_COLS;
    const row = Math.floor(i / CRASH_SHEET_COLS);
    const canvas = document.createElement('canvas');
    canvas.width = CRASH_CANVAS_WIDTH;
    canvas.height = CRASH_CANVAS_HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize crash sprite 2D context');
    ctx.drawImage(
      sheet,
      col * cellW,
      row * cellH,
      cellW,
      cellH,
      0,
      0,
      CRASH_CANVAS_WIDTH,
      CRASH_CANVAS_HEIGHT,
    );
    frames.push(canvas);
  }

  return {
    count: CRASH_FLIP_FRAMES,
    width: CRASH_CANVAS_WIDTH,
    height: CRASH_CANVAS_HEIGHT,
    frames,
    frameAnglesDeg,
    frameHeights,
    pivotY: PIVOT_Y,
    tirePlaneY,
  };
}

/** Loads the 12-frame Nano Banana 3 single-axis 3D sideways barrel-roll crash sprite sheet */
export function loadFerrariCrashRollSet(): Promise<CrashSpriteSet> {
  return sliceCrashSheet(ferrariCrashRollSheetUrl, ROLL_ANGLES_DEG, ROLL_HEIGHTS, ROLL_TIRE_Y);
}

/** Loads the 12-frame Nano Banana 3 OutRun-style forward bonnet-down vertical flip sprite sheet */
export function loadFerrariCrashFlipSet(): Promise<CrashSpriteSet> {
  return sliceCrashSheet(ferrariCrashFlipSheetUrl, FLIP_ANGLES_DEG, FLIP_HEIGHTS, FLIP_TIRE_Y);
}

/** Recolors all 12 3D crash frames to match the player's selected car paint */
export function buildPaintedCrashSpriteSet(base: CrashSpriteSet, paint: PlayerCarPaint): CrashSpriteSet {
  if (paint.original) return base;
  const lut = buildPaintLut(paint);
  const frames = base.frames.map((src) => {
    const w = src.width;
    const h = src.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not create painted crash sprite canvas');
    ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let p = 0; p < d.length; p += 4) {
      if (d[p + 3] === 0) continue;
      const r = d[p];
      if (!isCarBodyRedPixel(r, d[p + 1], d[p + 2])) continue;
      d[p] = lut[r * 3];
      d[p + 1] = lut[r * 3 + 1];
      d[p + 2] = lut[r * 3 + 2];
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  });
  return { ...base, frames };
}
