import surfWagonSheetUrl from './surfWagonSpriteSheet.webp';
import surfWagonHighSheetUrl from './surfWagonHighSpriteSheet.webp';
import type { CarAnchors, CarSpriteSet } from './carSprite';

export const SURF_WAGON_CANVAS_WIDTH = 364;
export const SURF_WAGON_CANVAS_HEIGHT = 252;
export const SURF_WAGON_YAW_STEPS = 13;
/** Matches the ±34° traffic turn sweep across 13 angles */
export const SURF_WAGON_MAX_YAW_RAD = (34 * Math.PI) / 180;
const SURF_WAGON_SHEET_COLS = 5;

/**
 * Exact 2D anchor positions (in 364×252 sprite coordinates) for all 13 turn angles
 * of the 80s wood-paneled surf station wagon (y00 full left .. y06 straight .. y12 full right).
 */
const SURF_WAGON_ANCHORS: CarAnchors[] = [
  { leftTire: { x: 176.0, y: 215.0 }, rightTire: { x: 276.0, y: 211.0 }, frontTire: { x: 41.0, y: 205.0 }, leftLight: { x: 162, y: 141, w: 28, h: 13 }, rightLight: { x: 302, y: 141, w: 28, h: 13 }, exhausts: [{ x: 226.0, y: 208 }] },
  { leftTire: { x: 167.3, y: 214.0 }, rightTire: { x: 270.0, y: 210.7 }, frontTire: { x: 45.0, y: 204.0 }, leftLight: { x: 149, y: 140, w: 28, h: 13 }, rightLight: { x: 294, y: 140, w: 28, h: 13 }, exhausts: [{ x: 218.7, y: 207 }] },
  { leftTire: { x: 158.7, y: 214.0 }, rightTire: { x: 264.0, y: 211.3 }, frontTire: { x: 50.0, y: 204.0 }, leftLight: { x: 136, y: 140, w: 28, h: 13 }, rightLight: { x: 285, y: 140, w: 28, h: 13 }, exhausts: [{ x: 211.3, y: 207 }] },
  { leftTire: { x: 150.0, y: 214.0 }, rightTire: { x: 258.0, y: 212.0 }, frontTire: { x: 55.0, y: 204.0 }, leftLight: { x: 123, y: 140, w: 28, h: 13 }, rightLight: { x: 277, y: 140, w: 28, h: 13 }, exhausts: [{ x: 204.0, y: 207 }] },
  { leftTire: { x: 141.3, y: 214.0 }, rightTire: { x: 252.0, y: 212.7 }, frontTire: { x: 66.0, y: 204.0 }, leftLight: { x: 110, y: 140, w: 28, h: 13 }, rightLight: { x: 269, y: 140, w: 28, h: 13 }, exhausts: [{ x: 196.7, y: 207 }] },
  { leftTire: { x: 132.7, y: 214.0 }, rightTire: { x: 246.0, y: 213.3 }, leftLight: { x: 97, y: 140, w: 28, h: 13 }, rightLight: { x: 260, y: 140, w: 28, h: 13 }, exhausts: [{ x: 189.3, y: 207 }] },
  { leftTire: { x: 124.0, y: 215.0 }, rightTire: { x: 240.0, y: 215.0 }, leftLight: { x: 84, y: 141, w: 28, h: 13 }, rightLight: { x: 252, y: 141, w: 28, h: 13 }, exhausts: [{ x: 182.0, y: 208 }] },
  { leftTire: { x: 118.0, y: 213.3 }, rightTire: { x: 231.3, y: 214.0 }, leftLight: { x: 76, y: 140, w: 28, h: 13 }, rightLight: { x: 239, y: 140, w: 28, h: 13 }, exhausts: [{ x: 174.7, y: 207 }] },
  { leftTire: { x: 112.0, y: 212.7 }, rightTire: { x: 222.7, y: 214.0 }, frontTire: { x: 296.0, y: 204.0 }, leftLight: { x: 67, y: 140, w: 28, h: 13 }, rightLight: { x: 226, y: 140, w: 28, h: 13 }, exhausts: [{ x: 167.3, y: 207 }] },
  { leftTire: { x: 106.0, y: 212.0 }, rightTire: { x: 214.0, y: 214.0 }, frontTire: { x: 310.0, y: 204.0 }, leftLight: { x: 59, y: 140, w: 28, h: 13 }, rightLight: { x: 213, y: 140, w: 28, h: 13 }, exhausts: [{ x: 160.0, y: 207 }] },
  { leftTire: { x: 100.0, y: 211.3 }, rightTire: { x: 205.3, y: 214.0 }, frontTire: { x: 315.0, y: 204.0 }, leftLight: { x: 51, y: 140, w: 28, h: 13 }, rightLight: { x: 200, y: 140, w: 28, h: 13 }, exhausts: [{ x: 152.7, y: 207 }] },
  { leftTire: { x: 94.0, y: 209.7 }, rightTire: { x: 196.7, y: 213.0 }, frontTire: { x: 319.0, y: 203.0 }, leftLight: { x: 42, y: 139, w: 28, h: 13 }, rightLight: { x: 187, y: 139, w: 28, h: 13 }, exhausts: [{ x: 145.3, y: 206 }] },
  { leftTire: { x: 88.0, y: 211.0 }, rightTire: { x: 188.0, y: 215.0 }, frontTire: { x: 322.0, y: 205.0 }, leftLight: { x: 34, y: 141, w: 28, h: 13 }, rightLight: { x: 174, y: 141, w: 28, h: 13 }, exhausts: [{ x: 138.0, y: 208 }] },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load surf wagon sprite sheet: ${url}`));
    img.src = url;
  });
}

function buildRollingWheelFrame(src: HTMLCanvasElement, anchors: CarAnchors): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create surf wagon wheel frame 2D context');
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
    return r < 95 && g < 95 && b < 118 && Math.abs(r - g) < 18;
  };

  const tires = anchors.frontTire
    ? [anchors.leftTire, anchors.rightTire, anchors.frontTire]
    : [anchors.leftTire, anchors.rightTire];

  for (const tire of tires) {
    const tx = Math.round(tire.x);
    const ty = Math.round(tire.y);
    const x0 = Math.max(0, tx - 18);
    const x1 = Math.min(w - 1, tx + 18);
    const y0 = Math.max(0, ty - 18);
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

async function sliceSurfWagonSheet(url: string): Promise<CarSpriteSet> {
  const sheet = await loadImage(url);
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];

  for (let i = 0; i < SURF_WAGON_YAW_STEPS; i++) {
    const col = i % SURF_WAGON_SHEET_COLS;
    const row = Math.floor(i / SURF_WAGON_SHEET_COLS);

    const f0 = document.createElement('canvas');
    f0.width = SURF_WAGON_CANVAS_WIDTH;
    f0.height = SURF_WAGON_CANVAS_HEIGHT;
    const ctx = f0.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize surf wagon sprite 2D context');
    ctx.drawImage(
      sheet,
      col * SURF_WAGON_CANVAS_WIDTH,
      row * SURF_WAGON_CANVAS_HEIGHT,
      SURF_WAGON_CANVAS_WIDTH,
      SURF_WAGON_CANVAS_HEIGHT,
      0,
      0,
      SURF_WAGON_CANVAS_WIDTH,
      SURF_WAGON_CANVAS_HEIGHT,
    );

    const f1 = buildRollingWheelFrame(f0, SURF_WAGON_ANCHORS[i]);
    frames.push([f0, f1]);
  }

  return {
    count: SURF_WAGON_YAW_STEPS,
    maxYawRad: SURF_WAGON_MAX_YAW_RAD,
    frames,
    anchors: SURF_WAGON_ANCHORS,
  };
}

/** Loads the low-angle 80s Woodie Surf Wagon sprite sheet (13 turn angles × 2 wheel frames) */
export function loadSurfWagonSpriteSet(): Promise<CarSpriteSet> {
  return sliceSurfWagonSheet(surfWagonSheetUrl);
}

/** Loads the ~12° elevated chase-cam Woodie Surf Wagon sprite sheet (for MED & HIGH camera modes) */
export function loadSurfWagonHighSpriteSet(): Promise<CarSpriteSet> {
  return sliceSurfWagonSheet(surfWagonHighSheetUrl);
}
