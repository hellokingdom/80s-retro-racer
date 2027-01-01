import colaTruckSheetUrl from './colaTruckSpriteSheet.webp';
import colaTruckHighSheetUrl from './colaTruckHighSpriteSheet.webp';
import type { CarAnchors, CarSpriteSet } from './carSprite';

export const COLA_TRUCK_CANVAS_WIDTH = 396;
export const COLA_TRUCK_CANVAS_HEIGHT = 348;
export const COLA_TRUCK_YAW_STEPS = 13;
/** Matches the inner ±31.5° yaw range used by traffic vehicles */
export const COLA_TRUCK_MAX_YAW_RAD = (31.5 * Math.PI) / 180;
const COLA_TRUCK_SHEET_COLS = 5;

/**
 * Exact 2D anchor positions (in 396×348 sprite coordinates) for all 13 turn angles
 * of the 80s Turbo Cola cab-over box truck (y00 full left .. y06 straight .. y12 full right).
 */
const COLA_TRUCK_ANCHORS: CarAnchors[] = [
  { leftTire: { x: 155.0, y: 306.0 }, rightTire: { x: 308.3, y: 298.0 }, frontTire: { x: 58.0, y: 282.0 }, leftLight: { x: 199, y: 231, w: 25, h: 10 }, rightLight: { x: 345, y: 229, w: 23, h: 10 }, roofLights: [{ x: 176.8, y: 33.4 }, { x: 266.9, y: 29.8 }, { x: 358.0, y: 33.4 }], exhausts: [{ x: 211.8, y: 289.0 }] },
  { leftTire: { x: 150.1, y: 307.0 }, rightTire: { x: 304.0, y: 299.0 }, frontTire: { x: 67.2, y: 283.0 }, leftLight: { x: 191, y: 230, w: 26, h: 12 }, rightLight: { x: 338, y: 230, w: 23, h: 10 }, roofLights: [{ x: 169.0, y: 30.5 }, { x: 277.6, y: 28.7 }, { x: 353.7, y: 33.5 }], exhausts: [{ x: 204.0, y: 290.0 }] },
  { leftTire: { x: 144.0, y: 307.0 }, rightTire: { x: 297.5, y: 299.0 }, frontTire: { x: 70.0, y: 284.0 }, leftLight: { x: 178, y: 230, w: 26, h: 11 }, rightLight: { x: 329, y: 230, w: 25, h: 10 }, roofLights: [{ x: 156.3, y: 30.6 }, { x: 266.4, y: 28.6 }, { x: 346.3, y: 32.8 }], exhausts: [{ x: 198.1, y: 288.0 }] },
  { leftTire: { x: 140.0, y: 306.0 }, rightTire: { x: 313.3, y: 300.0 }, frontTire: { x: 76.0, y: 284.0 }, leftLight: { x: 165, y: 230, w: 27, h: 12 }, rightLight: { x: 319, y: 230, w: 26, h: 10 }, roofLights: [{ x: 143.9, y: 29.0 }, { x: 255.3, y: 27.9 }, { x: 337.9, y: 31.9 }], exhausts: [{ x: 197.9, y: 289.0 }] },
  { leftTire: { x: 137.2, y: 305.0 }, rightTire: { x: 292.8, y: 303.0 }, frontTire: { x: 83.5, y: 284.0 }, leftLight: { x: 146, y: 231, w: 27, h: 12 }, rightLight: { x: 308, y: 231, w: 27, h: 12 }, roofLights: [{ x: 125.3, y: 29.0 }, { x: 239.9, y: 25.9 }, { x: 326.5, y: 26.5 }], exhausts: [{ x: 171.4, y: 291.0 }] },
  { leftTire: { x: 116.1, y: 305.0 }, rightTire: { x: 304.9, y: 306.0 }, leftLight: { x: 121, y: 231, w: 28, h: 12 }, rightLight: { x: 287, y: 231, w: 28, h: 12 }, roofLights: [{ x: 127.0, y: 25.0 }, { x: 196.0, y: 25.4 }, { x: 308.2, y: 26.4 }], exhausts: [{ x: 157.6, y: 292.0 }] },
  { leftTire: { x: 105.4, y: 305.0 }, rightTire: { x: 279.5, y: 308.0 }, leftLight: { x: 99, y: 230, w: 29, h: 13 }, rightLight: { x: 269, y: 231, w: 30, h: 12 }, roofLights: [{ x: 106.2, y: 25.9 }, { x: 197.8, y: 25.9 }, { x: 289.6, y: 25.9 }], exhausts: [{ x: 143.7, y: 294.0 }] },
  { leftTire: { x: 101.3, y: 305.0 }, rightTire: { x: 264.8, y: 305.0 }, leftLight: { x: 69, y: 232, w: 29, h: 12 }, rightLight: { x: 234, y: 232, w: 30, h: 11 }, roofLights: [{ x: 75.2, y: 28.0 }, { x: 165.4, y: 27.2 }, { x: 254.8, y: 27.0 }], exhausts: [{ x: 137.3, y: 291.0 }] },
  { leftTire: { x: 103.3, y: 305.0 }, rightTire: { x: 256.6, y: 306.0 }, frontTire: { x: 311.3, y: 284.0 }, leftLight: { x: 59, y: 231, w: 27, h: 12 }, rightLight: { x: 221, y: 231, w: 28, h: 12 }, roofLights: [{ x: 65.3, y: 28.0 }, { x: 172.5, y: 26.1 }, { x: 267.3, y: 28.7 }], exhausts: [{ x: 137.0, y: 292.0 }] },
  { leftTire: { x: 98.0, y: 301.0 }, rightTire: { x: 250.0, y: 305.0 }, frontTire: { x: 318.0, y: 284.0 }, leftLight: { x: 53, y: 229, w: 24, h: 11 }, rightLight: { x: 205, y: 229, w: 28, h: 12 }, roofLights: [{ x: 57.5, y: 30.8 }, { x: 160.0, y: 27.0 }, { x: 252.2, y: 30.5 }], exhausts: [{ x: 132.0, y: 290.0 }] },
  { leftTire: { x: 95.4, y: 301.0 }, rightTire: { x: 244.1, y: 308.0 }, frontTire: { x: 323.4, y: 284.0 }, leftLight: { x: 43, y: 229, w: 25, h: 11 }, rightLight: { x: 192, y: 230, w: 27, h: 11 }, roofLights: [{ x: 49.4, y: 32.5 }, { x: 147.6, y: 27.4 }, { x: 240.2, y: 27.8 }], exhausts: [{ x: 128.1, y: 294.0 }] },
  { leftTire: { x: 92.0, y: 301.0 }, rightTire: { x: 236.0, y: 306.0 }, frontTire: { x: 329.0, y: 284.0 }, leftLight: { x: 36, y: 229, w: 23, h: 10 }, rightLight: { x: 179, y: 230, w: 27, h: 11 }, roofLights: [{ x: 41.7, y: 33.0 }, { x: 135.9, y: 27.8 }, { x: 226.4, y: 30.1 }], exhausts: [{ x: 124.0, y: 292.0 }] },
  { leftTire: { x: 109.8, y: 297.0 }, rightTire: { x: 231.3, y: 306.0 }, frontTire: { x: 332.4, y: 283.0 }, leftLight: { x: 33, y: 228, w: 21, h: 10 }, rightLight: { x: 170, y: 229, w: 25, h: 12 }, roofLights: [{ x: 39.2, y: 36.6 }, { x: 128.7, y: 29.9 }, { x: 216.3, y: 31.5 }], exhausts: [{ x: 136.5, y: 292.0 }] },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load Turbo Cola truck sprite sheet: ${url}`));
    img.src = url;
  });
}

/**
 * Produces the second rolling wheel frame by subtly shifting dark rubber tread pixels
 * inside each visible dual-rear and front tire zone downward by 2px.
 */
function buildRollingWheelFrame(src: HTMLCanvasElement, anchors: CarAnchors): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create Turbo Cola truck wheel frame 2D context');
  ctx.drawImage(src, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const orig = new Uint8ClampedArray(imgData.data);
  const d = imgData.data;

  const isTireRubber = (idx: number): boolean => {
    const a = orig[idx + 3];
    if (a < 220) return false;
    const r = orig[idx];
    const g = orig[idx + 1];
    const b = orig[idx + 2];
    return r < 98 && g < 98 && b < 122 && Math.abs(r - g) < 18;
  };

  const tires = anchors.frontTire
    ? [anchors.leftTire, anchors.rightTire, anchors.frontTire]
    : [anchors.leftTire, anchors.rightTire];

  for (const tire of tires) {
    const tx = Math.round(tire.x);
    const ty = Math.round(tire.y);
    const x0 = Math.max(0, tx - 24);
    const x1 = Math.min(w - 1, tx + 24);
    const y0 = Math.max(0, ty - 24);
    const y1 = Math.min(h - 1, ty + 2);
    const spanY = y1 - y0 + 1;
    if (spanY <= 2) continue;

    for (let y = y0; y <= y1; y++) {
      const srcY = y0 + ((y - y0 - 2 + spanY) % spanY);
      for (let x = x0; x <= x1; x++) {
        const dstIdx = (y * w + x) * 4;
        const srcIdx = (srcY * w + x) * 4;
        if (isTireRubber(dstIdx) && isTireRubber(srcIdx)) {
          d[dstIdx] = orig[srcIdx];
          d[dstIdx + 1] = orig[srcIdx + 1];
          d[dstIdx + 2] = orig[srcIdx + 2];
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

async function sliceColaTruckSheet(url: string): Promise<CarSpriteSet> {
  const sheet = await loadImage(url);
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];

  for (let i = 0; i < COLA_TRUCK_YAW_STEPS; i++) {
    const col = i % COLA_TRUCK_SHEET_COLS;
    const row = Math.floor(i / COLA_TRUCK_SHEET_COLS);

    const f0 = document.createElement('canvas');
    f0.width = COLA_TRUCK_CANVAS_WIDTH;
    f0.height = COLA_TRUCK_CANVAS_HEIGHT;
    const ctx = f0.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize Turbo Cola truck sprite 2D context');
    ctx.drawImage(
      sheet,
      col * COLA_TRUCK_CANVAS_WIDTH,
      row * COLA_TRUCK_CANVAS_HEIGHT,
      COLA_TRUCK_CANVAS_WIDTH,
      COLA_TRUCK_CANVAS_HEIGHT,
      0,
      0,
      COLA_TRUCK_CANVAS_WIDTH,
      COLA_TRUCK_CANVAS_HEIGHT,
    );

    const f1 = buildRollingWheelFrame(f0, COLA_TRUCK_ANCHORS[i]);
    frames.push([f0, f1]);
  }

  return {
    count: COLA_TRUCK_YAW_STEPS,
    maxYawRad: COLA_TRUCK_MAX_YAW_RAD,
    frames,
    anchors: COLA_TRUCK_ANCHORS,
  };
}

/** Loads the low-angle 80s Turbo Cola cab-over box truck sprite sheet (13 turn angles × 2 wheel frames) */
export function loadColaTruckSpriteSet(): Promise<CarSpriteSet> {
  return sliceColaTruckSheet(colaTruckSheetUrl);
}

/** Loads the ~12° elevated chase-cam Turbo Cola box truck sprite sheet (for MED & HIGH camera modes) */
export function loadColaTruckHighSpriteSet(): Promise<CarSpriteSet> {
  return sliceColaTruckSheet(colaTruckHighSheetUrl);
}
