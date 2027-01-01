import flipSheetUrl from './heroCarFlipSheet.webp';
import { HERO_FLIP } from './heroCarData';
import {
  buildPaintLut,
  CAR_CANVAS_WIDTH,
  isCarBodyRedPixel,
  LAMP_ALPHA,
  type CarSpriteSet,
  type PlayerCarPaint,
} from './carSprite';

export const CRASH_SHEET_COLS = 4;
export const CRASH_CANVAS_WIDTH = CAR_CANVAS_WIDTH; // 340 — matches player car sprite width 1:1

export interface CrashSpriteSet {
  /** Number of 3D rotation frames covering a complete 360° flip */
  count: number;
  width: number;
  height: number;
  /** The car at each turn, cut from the sheet */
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

/** Slices a crash sheet: evenly spaced turns of the car, four to a row */
async function sliceCrashSheet(
  url: string,
  { height, pivotY, tirePlaneY, frameHeights }: typeof HERO_FLIP,
): Promise<CrashSpriteSet> {
  const count = frameHeights.length;
  const sheet = await loadImage(url);
  const frames: HTMLCanvasElement[] = [];

  for (let i = 0; i < count; i++) {
    const col = i % CRASH_SHEET_COLS;
    const row = Math.floor(i / CRASH_SHEET_COLS);
    const canvas = document.createElement('canvas');
    canvas.width = CRASH_CANVAS_WIDTH;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize crash sprite 2D context');
    ctx.drawImage(sheet, -col * CRASH_CANVAS_WIDTH, -row * height);
    frames.push(canvas);
  }

  return {
    count,
    width: CRASH_CANVAS_WIDTH,
    height,
    frames,
    frameAnglesDeg: frames.map((_, i) => (i * 360) / count),
    frameHeights,
    pivotY,
    tirePlaneY,
  };
}

const ROLL_FRAMES = 20;
const ROLL_HEIGHT = 300;
const ROLL_PIVOT_Y = 150;
/** How far above the tyres the car's middle is, which it rolls about */
const ROLL_CENTRE = 62;
/** Steering frames the nose swings through on each side as the car rolls */
const ROLL_SWING = 4;

/**
 * The sideways barrel roll, turned from the car's own (painted) sprites: from behind, a rolling
 * car simply turns on the spot. Its nose swings from side to side as it goes, for some depth.
 */
export function buildCrashRollSet(car: CarSpriteSet): CrashSpriteSet {
  const mid = (car.count - 1) / 2;
  const turns = Array.from({ length: ROLL_FRAMES }, (_, i) => i / ROLL_FRAMES);
  const frames = turns.map((turn) => {
    const k = Math.round(mid + ROLL_SWING * Math.sin(turn * Math.PI * 2));
    const { leftTire, rightTire } = car.anchors[k];
    const canvas = document.createElement('canvas');
    canvas.width = CRASH_CANVAS_WIDTH;
    canvas.height = ROLL_HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize crash roll 2D context');
    ctx.translate(CRASH_CANVAS_WIDTH / 2, ROLL_PIVOT_Y);
    ctx.rotate(turn * Math.PI * 2);
    ctx.drawImage(car.frames[k][0], -CRASH_CANVAS_WIDTH / 2, ROLL_CENTRE - (leftTire.y + rightTire.y) / 2);
    return canvas;
  });
  return {
    count: ROLL_FRAMES,
    width: CRASH_CANVAS_WIDTH,
    height: ROLL_HEIGHT,
    frames,
    frameAnglesDeg: turns.map((turn) => turn * 360),
    frameHeights: turns.map(() => ROLL_HEIGHT),
    pivotY: ROLL_PIVOT_Y,
    tirePlaneY: ROLL_PIVOT_Y + ROLL_CENTRE,
  };
}

/** Loads the 3D forward bonnet-down vertical flip sprite sheet */
export function loadHeroCarCrashFlipSet(): Promise<CrashSpriteSet> {
  return sliceCrashSheet(flipSheetUrl, HERO_FLIP);
}

/** Recolors all the 3D crash frames to match the player's selected car paint */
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
      if (d[p + 3] === 0 || d[p + 3] === LAMP_ALPHA) continue;
      const r = d[p];
      if (!isCarBodyRedPixel(r, d[p + 1], d[p + 2])) continue;
      const tone = (r + d[p + 1]) * 3;
      d[p] = lut[tone];
      d[p + 1] = lut[tone + 1];
      d[p + 2] = lut[tone + 2];
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  });
  return { ...base, frames };
}
