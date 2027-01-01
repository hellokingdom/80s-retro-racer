import superbikeSheetUrl from './superbikeSpriteSheet.webp';
import superbikeHighSheetUrl from './superbikeHighSpriteSheet.webp';
import type { CarAnchors, CarSpriteSet } from './carSprite';

export const SUPERBIKE_CANVAS_WIDTH = 200;
export const SUPERBIKE_CANVAS_HEIGHT = 208;
export const SUPERBIKE_YAW_STEPS = 13;
/** Matches the crisp 80s Hang-On lean/turn angles across ±34° */
export const SUPERBIKE_MAX_YAW_RAD = (34 * Math.PI) / 180;
const SUPERBIKE_SHEET_COLS = 5;

/**
 * Exact 2D anchor positions (in 200×208 sprite coordinates) for all 13 turn angles
 * of the 80s Hang-On style superbike (y00 full left .. y06 straight .. y12 full right).
 */
const SUPERBIKE_ANCHORS: CarAnchors[] = [
  { leftTire: { x: 99.0, y: 171.0 }, rightTire: { x: 119.0, y: 171.0 }, leftLight: { x: 119, y: 76, w: 12, h: 8 }, rightLight: { x: 119, y: 76, w: 12, h: 8 }, exhausts: [{ x: 109.0, y: 165 }] },
  { leftTire: { x: 98.5, y: 171.0 }, rightTire: { x: 118.5, y: 171.0 }, leftLight: { x: 118, y: 76, w: 12, h: 8 }, rightLight: { x: 118, y: 76, w: 12, h: 8 }, exhausts: [{ x: 108.5, y: 165 }] },
  { leftTire: { x: 98.0, y: 171.0 }, rightTire: { x: 118.0, y: 171.0 }, leftLight: { x: 116, y: 76, w: 12, h: 8 }, rightLight: { x: 116, y: 76, w: 12, h: 8 }, exhausts: [{ x: 108.0, y: 165 }] },
  { leftTire: { x: 99.0, y: 171.0 }, rightTire: { x: 119.0, y: 171.0 }, leftLight: { x: 113, y: 76, w: 12, h: 8 }, rightLight: { x: 113, y: 76, w: 12, h: 8 }, exhausts: [{ x: 109.0, y: 165 }] },
  { leftTire: { x: 98.0, y: 171.0 }, rightTire: { x: 118.0, y: 171.0 }, leftLight: { x: 109, y: 74, w: 12, h: 8 }, rightLight: { x: 109, y: 74, w: 12, h: 8 }, exhausts: [{ x: 108.0, y: 165 }] },
  { leftTire: { x: 97.0, y: 171.0 }, rightTire: { x: 117.0, y: 171.0 }, leftLight: { x: 111, y: 75, w: 12, h: 8 }, rightLight: { x: 111, y: 75, w: 12, h: 8 }, exhausts: [{ x: 107.0, y: 165 }] },
  { leftTire: { x: 90.0, y: 171.0 }, rightTire: { x: 110.0, y: 171.0 }, leftLight: { x: 94, y: 76, w: 12, h: 8 }, rightLight: { x: 94, y: 76, w: 12, h: 8 }, exhausts: [{ x: 100.0, y: 165 }] },
  { leftTire: { x: 81.0, y: 171.0 }, rightTire: { x: 101.0, y: 171.0 }, leftLight: { x: 71, y: 76, w: 12, h: 8 }, rightLight: { x: 71, y: 76, w: 12, h: 8 }, exhausts: [{ x: 91.0, y: 165 }] },
  { leftTire: { x: 80.0, y: 171.0 }, rightTire: { x: 100.0, y: 171.0 }, leftLight: { x: 66, y: 77, w: 12, h: 8 }, rightLight: { x: 66, y: 77, w: 12, h: 8 }, exhausts: [{ x: 90.0, y: 165 }] },
  { leftTire: { x: 80.0, y: 171.0 }, rightTire: { x: 100.0, y: 171.0 }, leftLight: { x: 63, y: 77, w: 12, h: 8 }, rightLight: { x: 63, y: 77, w: 12, h: 8 }, exhausts: [{ x: 90.0, y: 165 }] },
  { leftTire: { x: 79.0, y: 171.0 }, rightTire: { x: 99.0, y: 171.0 }, leftLight: { x: 65, y: 77, w: 12, h: 8 }, rightLight: { x: 65, y: 77, w: 12, h: 8 }, exhausts: [{ x: 89.0, y: 165 }] },
  { leftTire: { x: 79.0, y: 171.0 }, rightTire: { x: 99.0, y: 171.0 }, leftLight: { x: 68, y: 77, w: 12, h: 8 }, rightLight: { x: 68, y: 77, w: 12, h: 8 }, exhausts: [{ x: 89.0, y: 165 }] },
  { leftTire: { x: 79.0, y: 171.0 }, rightTire: { x: 99.0, y: 171.0 }, leftLight: { x: 63, y: 78, w: 12, h: 8 }, rightLight: { x: 63, y: 78, w: 12, h: 8 }, exhausts: [{ x: 89.0, y: 165 }] },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load superbike sprite sheet: ${url}`));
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
  if (!ctx) throw new Error('Could not create superbike wheel frame 2D context');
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

  const cx = Math.round((anchors.leftTire.x + anchors.rightTire.x) * 0.5);
  const cy = Math.round(anchors.leftTire.y);
  const x0 = Math.max(0, cx - 22);
  const x1 = Math.min(w - 1, cx + 22);
  const y0 = Math.max(0, cy - 30);
  const y1 = Math.min(h - 1, cy + 2);
  const spanY = y1 - y0 + 1;

  if (spanY > 2) {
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

async function sliceSuperbikeSheet(url: string): Promise<CarSpriteSet> {
  const sheet = await loadImage(url);
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];

  for (let i = 0; i < SUPERBIKE_YAW_STEPS; i++) {
    const col = i % SUPERBIKE_SHEET_COLS;
    const row = Math.floor(i / SUPERBIKE_SHEET_COLS);

    const f0 = document.createElement('canvas');
    f0.width = SUPERBIKE_CANVAS_WIDTH;
    f0.height = SUPERBIKE_CANVAS_HEIGHT;
    const ctx = f0.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize superbike sprite 2D context');
    ctx.drawImage(
      sheet,
      col * SUPERBIKE_CANVAS_WIDTH,
      row * SUPERBIKE_CANVAS_HEIGHT,
      SUPERBIKE_CANVAS_WIDTH,
      SUPERBIKE_CANVAS_HEIGHT,
      0,
      0,
      SUPERBIKE_CANVAS_WIDTH,
      SUPERBIKE_CANVAS_HEIGHT,
    );

    const f1 = buildRollingWheelFrame(f0, SUPERBIKE_ANCHORS[i]);
    frames.push([f0, f1]);
  }

  return {
    count: SUPERBIKE_YAW_STEPS,
    maxYawRad: SUPERBIKE_MAX_YAW_RAD,
    frames,
    anchors: SUPERBIKE_ANCHORS,
  };
}

/** Loads the low-angle 80s Hang-On style superbike sprite sheet (13 turn angles × 2 wheel frames) */
export function loadSuperbikeSpriteSet(): Promise<CarSpriteSet> {
  return sliceSuperbikeSheet(superbikeSheetUrl);
}

/** Loads the ~12° elevated chase-cam superbike sprite sheet (for MED & HIGH camera modes) */
export function loadSuperbikeHighSpriteSet(): Promise<CarSpriteSet> {
  return sliceSuperbikeSheet(superbikeHighSheetUrl);
}
