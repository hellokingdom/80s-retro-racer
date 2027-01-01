import camperSheetUrl from './camperSpriteSheet.webp';
import camperHighSheetUrl from './camperHighSpriteSheet.webp';
import {
  buildPaintedCarSpriteSets,
  type CarAnchors,
  type CarPaint,
  type CarSpriteSet,
} from './carSprite';

export const CAMPER_CANVAS_WIDTH = 356;
export const CAMPER_CANVAS_HEIGHT = 252;
export const CAMPER_YAW_STEPS = 13;
/** Matches the inner ±31.5° yaw range used by traffic sports cars */
export const CAMPER_MAX_YAW_RAD = (31.5 * Math.PI) / 180;
const CAMPER_SHEET_COLS = 5;

/** Two-tone vintage VW camper paint jobs (upper roof stays cream; lower red body is remapped) */
export interface CamperPaintMeta {
  id: string;
  name: string;
}

const CAMPER_RECOLOR_PAINTS: CarPaint[] = [
  { id: 'camperTeal', name: 'SURF TEAL CAMPER', shadow: [6, 72, 78], mid: [28, 168, 166], highlight: [148, 240, 232] },
  { id: 'camperYellow', name: 'SUNSHINE CAMPER', shadow: [132, 86, 6], mid: [232, 178, 28], highlight: [255, 240, 148] },
  { id: 'camperBlue', name: 'PACIFIC BLUE CAMPER', shadow: [16, 44, 118], mid: [44, 118, 218], highlight: [152, 206, 255] },
  { id: 'camperMint', name: 'SEAFOAM CAMPER', shadow: [22, 88, 62], mid: [68, 178, 132], highlight: [176, 242, 210] },
];

export const CAMPER_PAINTS: CamperPaintMeta[] = [
  { id: 'camperRed', name: 'CLASSIC RED CAMPER' },
  ...CAMPER_RECOLOR_PAINTS.map(({ id, name }) => ({ id, name })),
];

/**
 * Exact 2D anchor positions (in 356×252 sprite coordinates) for all 13 turn angles
 * of the camper bus sprite sheet (y00 full left .. y06 straight .. y12 full right).
 */
const CAMPER_ANCHORS: CarAnchors[] = [
  { leftTire: { x: 150.2, y: 215.0 }, rightTire: { x: 287.9, y: 209.0 }, frontTire: { x: 49.1, y: 195.0 }, leftLight: { x: 194, y: 135, w: 14, h: 15 }, rightLight: { x: 310, y: 134, w: 12, h: 16 }, exhausts: [{ x: 184.6, y: 203.0 }] },
  { leftTire: { x: 143.5, y: 215.0 }, rightTire: { x: 286.6, y: 210.0 }, frontTire: { x: 53.0, y: 195.0 }, leftLight: { x: 184, y: 135, w: 14, h: 18 }, rightLight: { x: 304, y: 134, w: 13, h: 17 }, exhausts: [{ x: 179.3, y: 203.0 }] },
  { leftTire: { x: 136.2, y: 214.0 }, rightTire: { x: 285.0, y: 209.0 }, frontTire: { x: 55.8, y: 194.0 }, leftLight: { x: 174, y: 134, w: 15, h: 16 }, rightLight: { x: 299, y: 134, w: 12, h: 16 }, exhausts: [{ x: 173.4, y: 202.0 }] },
  { leftTire: { x: 125.8, y: 215.0 }, rightTire: { x: 274.4, y: 212.0 }, frontTire: { x: 62.3, y: 195.0 }, leftLight: { x: 159, y: 135, w: 14, h: 16 }, rightLight: { x: 288, y: 135, w: 13, h: 16 }, exhausts: [{ x: 162.9, y: 203.0 }] },
  { leftTire: { x: 116.4, y: 215.0 }, rightTire: { x: 268.2, y: 213.0 }, frontTire: { x: 66.6, y: 195.0 }, leftLight: { x: 145, y: 136, w: 14, h: 16 }, rightLight: { x: 279, y: 136, w: 14, h: 15 }, exhausts: [{ x: 154.3, y: 203.0 }] },
  { leftTire: { x: 105.9, y: 215.0 }, rightTire: { x: 265.4, y: 214.0 }, leftLight: { x: 125, y: 136, w: 14, h: 16 }, rightLight: { x: 261, y: 136, w: 14, h: 16 }, exhausts: [{ x: 145.8, y: 203.0 }] },
  { leftTire: { x: 97.0, y: 215.0 }, rightTire: { x: 256.8, y: 214.0 }, leftLight: { x: 97, y: 136, w: 13, h: 17 }, rightLight: { x: 243, y: 137, w: 14, h: 16 }, exhausts: [{ x: 136.9, y: 203.0 }] },
  { leftTire: { x: 86.7, y: 213.0 }, rightTire: { x: 250.2, y: 214.0 }, leftLight: { x: 77, y: 135, w: 13, h: 17 }, rightLight: { x: 219, y: 135, w: 13, h: 17 }, exhausts: [{ x: 127.6, y: 202.0 }] },
  { leftTire: { x: 86.9, y: 213.0 }, rightTire: { x: 243.9, y: 215.0 }, frontTire: { x: 284.4, y: 195.0 }, leftLight: { x: 69, y: 136, w: 14, h: 16 }, rightLight: { x: 207, y: 135, w: 14, h: 18 }, exhausts: [{ x: 126.2, y: 203.0 }] },
  { leftTire: { x: 84.2, y: 212.0 }, rightTire: { x: 236.7, y: 214.0 }, frontTire: { x: 287.2, y: 194.0 }, leftLight: { x: 62, y: 134, w: 12, h: 17 }, rightLight: { x: 194, y: 134, w: 14, h: 18 }, exhausts: [{ x: 122.3, y: 202.0 }] },
  { leftTire: { x: 79.8, y: 211.0 }, rightTire: { x: 228.0, y: 215.0 }, frontTire: { x: 295.1, y: 194.0 }, leftLight: { x: 52, y: 134, w: 12, h: 15 }, rightLight: { x: 181, y: 134, w: 12, h: 15 }, exhausts: [{ x: 116.8, y: 203.0 }] },
  { leftTire: { x: 77.2, y: 210.0 }, rightTire: { x: 222.2, y: 215.0 }, frontTire: { x: 297.5, y: 196.0 }, leftLight: { x: 47, y: 134, w: 12, h: 14 }, rightLight: { x: 173, y: 134, w: 14, h: 15 }, exhausts: [{ x: 113.5, y: 203.0 }] },
  { leftTire: { x: 74.8, y: 210.0 }, rightTire: { x: 217.2, y: 214.0 }, frontTire: { x: 301.7, y: 194.0 }, leftLight: { x: 42, y: 134, w: 13, h: 15 }, rightLight: { x: 165, y: 135, w: 14, h: 14 }, exhausts: [{ x: 110.4, y: 202.0 }] },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load camper sprite sheet: ${url}`));
    img.src = url;
  });
}

/**
 * Produces the second rolling wheel frame by subtly shifting dark rubber tread pixels
 * inside each visible tire contact zone downward by 2px.
 */
function buildRollingWheelFrame(src: HTMLCanvasElement, anchors: CarAnchors): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create camper wheel frame 2D context');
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

async function buildCamperVariantsFromSheet(url: string): Promise<CarSpriteSet[]> {
  const sheet = await loadImage(url);
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];

  for (let i = 0; i < CAMPER_YAW_STEPS; i++) {
    const col = i % CAMPER_SHEET_COLS;
    const row = Math.floor(i / CAMPER_SHEET_COLS);

    const f0 = document.createElement('canvas');
    f0.width = CAMPER_CANVAS_WIDTH;
    f0.height = CAMPER_CANVAS_HEIGHT;
    const ctx = f0.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize camper sprite 2D context');
    ctx.drawImage(
      sheet,
      col * CAMPER_CANVAS_WIDTH,
      row * CAMPER_CANVAS_HEIGHT,
      CAMPER_CANVAS_WIDTH,
      CAMPER_CANVAS_HEIGHT,
      0,
      0,
      CAMPER_CANVAS_WIDTH,
      CAMPER_CANVAS_HEIGHT,
    );

    const f1 = buildRollingWheelFrame(f0, CAMPER_ANCHORS[i]);
    frames.push([f0, f1]);
  }

  const redBase: CarSpriteSet = {
    count: CAMPER_YAW_STEPS,
    maxYawRad: CAMPER_MAX_YAW_RAD,
    frames,
    anchors: CAMPER_ANCHORS,
    boxedLamps: true,
  };

  return [redBase, ...buildPaintedCarSpriteSets(redBase, CAMPER_RECOLOR_PAINTS)];
}

/** Loads the low-angle camper bus sprite sheet and builds the classic red + vintage two-tone paint sets */
export function loadCamperSpriteSets(): Promise<CarSpriteSet[]> {
  return buildCamperVariantsFromSheet(camperSheetUrl);
}

/** Loads the ~12° elevated chase-cam camper bus sprite sheet and builds all 5 vintage paint sets */
export function loadCamperHighSpriteSets(): Promise<CarSpriteSet[]> {
  return buildCamperVariantsFromSheet(camperHighSheetUrl);
}
