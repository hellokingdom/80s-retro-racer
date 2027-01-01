import policeSheetUrl from './policeSpriteSheet.webp';
import policeHighSheetUrl from './policeHighSpriteSheet.webp';
import type { CarAnchors, CarSpriteSet } from './carSprite';

export const POLICE_CANVAS_WIDTH = 360;
export const POLICE_CANVAS_HEIGHT = 236;
export const POLICE_YAW_STEPS = 13;
/** Matches the ±34° traffic turn sweep across 13 angles */
export const POLICE_MAX_YAW_RAD = (34 * Math.PI) / 180;
const POLICE_SHEET_COLS = 5;

/**
 * Exact 2D anchor positions (in 360×236 sprite coordinates) for all 13 turn angles
 * of the 80s Highway Patrol police cruiser (roofLights = [redBeacon, blueBeacon]).
 */
const POLICE_ANCHORS: CarAnchors[] = [
  { leftTire: { x: 174.0, y: 198.0 }, rightTire: { x: 274.0, y: 194.0 }, frontTire: { x: 43.0, y: 188.0 }, leftLight: { x: 160, y: 126, w: 28, h: 13 }, rightLight: { x: 300, y: 126, w: 28, h: 13 }, roofLights: [{ x: 132.0, y: 45.0 }, { x: 211.0, y: 47.0 }], exhausts: [{ x: 224.0, y: 191 }] },
  { leftTire: { x: 165.3, y: 199.0 }, rightTire: { x: 268.0, y: 195.7 }, frontTire: { x: 47.0, y: 189.0 }, leftLight: { x: 147, y: 127, w: 28, h: 13 }, rightLight: { x: 292, y: 127, w: 28, h: 13 }, roofLights: [{ x: 129.0, y: 42.0 }, { x: 207.0, y: 43.0 }], exhausts: [{ x: 216.7, y: 192 }] },
  { leftTire: { x: 156.7, y: 199.0 }, rightTire: { x: 262.0, y: 196.3 }, frontTire: { x: 51.0, y: 189.0 }, leftLight: { x: 134, y: 127, w: 28, h: 13 }, rightLight: { x: 283, y: 127, w: 28, h: 13 }, roofLights: [{ x: 127.0, y: 41.0 }, { x: 209.0, y: 42.0 }], exhausts: [{ x: 209.3, y: 192 }] },
  { leftTire: { x: 148.0, y: 198.0 }, rightTire: { x: 256.0, y: 196.0 }, frontTire: { x: 58.0, y: 188.0 }, leftLight: { x: 121, y: 126, w: 28, h: 13 }, rightLight: { x: 275, y: 126, w: 28, h: 13 }, roofLights: [{ x: 128.0, y: 40.0 }, { x: 211.0, y: 41.0 }], exhausts: [{ x: 202.0, y: 191 }] },
  { leftTire: { x: 139.3, y: 199.0 }, rightTire: { x: 250.0, y: 197.7 }, frontTire: { x: 66.0, y: 189.0 }, leftLight: { x: 108, y: 127, w: 28, h: 13 }, rightLight: { x: 267, y: 127, w: 28, h: 13 }, roofLights: [{ x: 126.0, y: 38.0 }, { x: 212.0, y: 38.0 }], exhausts: [{ x: 194.7, y: 192 }] },
  { leftTire: { x: 130.7, y: 199.0 }, rightTire: { x: 244.0, y: 198.3 }, leftLight: { x: 95, y: 127, w: 28, h: 13 }, rightLight: { x: 258, y: 127, w: 28, h: 13 }, roofLights: [{ x: 128.0, y: 37.0 }, { x: 216.0, y: 38.0 }], exhausts: [{ x: 187.3, y: 192 }] },
  { leftTire: { x: 122.0, y: 198.0 }, rightTire: { x: 238.0, y: 198.0 }, leftLight: { x: 82, y: 126, w: 28, h: 13 }, rightLight: { x: 250, y: 126, w: 28, h: 13 }, roofLights: [{ x: 137.0, y: 38.0 }, { x: 229.0, y: 38.0 }], exhausts: [{ x: 180.0, y: 191 }] },
  { leftTire: { x: 116.0, y: 198.3 }, rightTire: { x: 229.3, y: 199.0 }, leftLight: { x: 74, y: 127, w: 28, h: 13 }, rightLight: { x: 237, y: 127, w: 28, h: 13 }, roofLights: [{ x: 148.0, y: 35.0 }, { x: 234.0, y: 35.0 }], exhausts: [{ x: 172.7, y: 192 }] },
  { leftTire: { x: 110.0, y: 197.7 }, rightTire: { x: 220.7, y: 199.0 }, frontTire: { x: 290.0, y: 189.0 }, leftLight: { x: 65, y: 127, w: 28, h: 13 }, rightLight: { x: 224, y: 127, w: 28, h: 13 }, roofLights: [{ x: 150.0, y: 35.0 }, { x: 233.0, y: 35.0 }], exhausts: [{ x: 165.3, y: 192 }] },
  { leftTire: { x: 104.0, y: 197.0 }, rightTire: { x: 212.0, y: 199.0 }, frontTire: { x: 297.0, y: 189.0 }, leftLight: { x: 57, y: 127, w: 28, h: 13 }, rightLight: { x: 211, y: 127, w: 28, h: 13 }, roofLights: [{ x: 153.0, y: 38.0 }, { x: 233.0, y: 38.0 }], exhausts: [{ x: 158.0, y: 192 }] },
  { leftTire: { x: 98.0, y: 195.3 }, rightTire: { x: 203.3, y: 198.0 }, frontTire: { x: 307.0, y: 188.0 }, leftLight: { x: 49, y: 126, w: 28, h: 13 }, rightLight: { x: 198, y: 126, w: 28, h: 13 }, roofLights: [{ x: 157.0, y: 38.0 }, { x: 236.0, y: 38.0 }], exhausts: [{ x: 150.7, y: 191 }] },
  { leftTire: { x: 92.0, y: 194.7 }, rightTire: { x: 194.7, y: 198.0 }, frontTire: { x: 312.0, y: 188.0 }, leftLight: { x: 40, y: 126, w: 28, h: 13 }, rightLight: { x: 185, y: 126, w: 28, h: 13 }, roofLights: [{ x: 157.0, y: 38.0 }, { x: 233.0, y: 39.0 }], exhausts: [{ x: 143.3, y: 191 }] },
  { leftTire: { x: 86.0, y: 194.0 }, rightTire: { x: 186.0, y: 198.0 }, frontTire: { x: 317.0, y: 188.0 }, leftLight: { x: 32, y: 126, w: 28, h: 13 }, rightLight: { x: 172, y: 126, w: 28, h: 13 }, roofLights: [{ x: 155.0, y: 39.0 }, { x: 232.0, y: 40.0 }], exhausts: [{ x: 136.0, y: 191 }] },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load police cruiser sprite sheet: ${url}`));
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
  if (!ctx) throw new Error('Could not create police wheel frame 2D context');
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

/** Exact 2D anchor positions for the ~12° elevated chase-cam Highway Patrol cruiser */
const POLICE_HIGH_ANCHORS: CarAnchors[] = [
  { leftTire: { x: 174.0, y: 199.0 }, rightTire: { x: 274.0, y: 195.0 }, frontTire: { x: 43.0, y: 189.0 }, leftLight: { x: 160, y: 129, w: 28, h: 13 }, rightLight: { x: 300, y: 129, w: 28, h: 13 }, roofLights: [{ x: 131.0, y: 33.0 }, { x: 211.0, y: 31.0 }], exhausts: [{ x: 224.0, y: 192 }] },
  { leftTire: { x: 165.3, y: 199.0 }, rightTire: { x: 268.0, y: 195.7 }, frontTire: { x: 48.0, y: 189.0 }, leftLight: { x: 147, y: 129, w: 28, h: 13 }, rightLight: { x: 292, y: 129, w: 28, h: 13 }, roofLights: [{ x: 129.0, y: 29.0 }, { x: 210.0, y: 28.0 }], exhausts: [{ x: 216.7, y: 192 }] },
  { leftTire: { x: 156.7, y: 199.0 }, rightTire: { x: 262.0, y: 196.3 }, frontTire: { x: 51.0, y: 189.0 }, leftLight: { x: 134, y: 129, w: 28, h: 13 }, rightLight: { x: 283, y: 129, w: 28, h: 13 }, roofLights: [{ x: 126.0, y: 28.0 }, { x: 210.0, y: 28.0 }], exhausts: [{ x: 209.3, y: 192 }] },
  { leftTire: { x: 148.0, y: 199.0 }, rightTire: { x: 256.0, y: 197.0 }, frontTire: { x: 58.0, y: 189.0 }, leftLight: { x: 121, y: 129, w: 28, h: 13 }, rightLight: { x: 275, y: 129, w: 28, h: 13 }, roofLights: [{ x: 128.0, y: 26.0 }, { x: 211.0, y: 25.0 }], exhausts: [{ x: 202.0, y: 192 }] },
  { leftTire: { x: 139.3, y: 199.0 }, rightTire: { x: 250.0, y: 197.7 }, frontTire: { x: 67.0, y: 189.0 }, leftLight: { x: 108, y: 129, w: 28, h: 13 }, rightLight: { x: 267, y: 129, w: 28, h: 13 }, roofLights: [{ x: 126.0, y: 25.0 }, { x: 213.0, y: 25.0 }], exhausts: [{ x: 194.7, y: 192 }] },
  { leftTire: { x: 130.7, y: 199.0 }, rightTire: { x: 244.0, y: 198.3 }, leftLight: { x: 95, y: 129, w: 28, h: 13 }, rightLight: { x: 258, y: 129, w: 28, h: 13 }, roofLights: [{ x: 128.0, y: 25.0 }, { x: 219.0, y: 24.0 }], exhausts: [{ x: 187.3, y: 192 }] },
  { leftTire: { x: 122.0, y: 199.0 }, rightTire: { x: 238.0, y: 199.0 }, leftLight: { x: 82, y: 129, w: 28, h: 13 }, rightLight: { x: 250, y: 129, w: 28, h: 13 }, roofLights: [{ x: 137.0, y: 28.0 }, { x: 229.0, y: 28.0 }], exhausts: [{ x: 180.0, y: 192 }] },
  { leftTire: { x: 116.0, y: 198.3 }, rightTire: { x: 229.3, y: 199.0 }, leftLight: { x: 74, y: 129, w: 28, h: 13 }, rightLight: { x: 237, y: 129, w: 28, h: 13 }, roofLights: [{ x: 144.0, y: 24.0 }, { x: 235.0, y: 24.0 }], exhausts: [{ x: 172.7, y: 192 }] },
  { leftTire: { x: 110.0, y: 197.7 }, rightTire: { x: 220.7, y: 199.0 }, frontTire: { x: 294.0, y: 189.0 }, leftLight: { x: 65, y: 129, w: 28, h: 13 }, rightLight: { x: 224, y: 129, w: 28, h: 13 }, roofLights: [{ x: 148.0, y: 24.0 }, { x: 236.0, y: 25.0 }], exhausts: [{ x: 165.3, y: 192 }] },
  { leftTire: { x: 104.0, y: 197.0 }, rightTire: { x: 212.0, y: 199.0 }, frontTire: { x: 303.0, y: 189.0 }, leftLight: { x: 57, y: 129, w: 28, h: 13 }, rightLight: { x: 211, y: 129, w: 28, h: 13 }, roofLights: [{ x: 151.0, y: 25.0 }, { x: 234.0, y: 26.0 }], exhausts: [{ x: 158.0, y: 192 }] },
  { leftTire: { x: 98.0, y: 196.3 }, rightTire: { x: 203.3, y: 199.0 }, frontTire: { x: 309.0, y: 189.0 }, leftLight: { x: 49, y: 129, w: 28, h: 13 }, rightLight: { x: 198, y: 129, w: 28, h: 13 }, roofLights: [{ x: 152.0, y: 27.0 }, { x: 233.0, y: 28.0 }], exhausts: [{ x: 150.7, y: 192 }] },
  { leftTire: { x: 92.0, y: 195.7 }, rightTire: { x: 194.7, y: 199.0 }, frontTire: { x: 312.0, y: 189.0 }, leftLight: { x: 40, y: 129, w: 28, h: 13 }, rightLight: { x: 185, y: 129, w: 28, h: 13 }, roofLights: [{ x: 150.0, y: 28.0 }, { x: 231.5, y: 29.0 }], exhausts: [{ x: 143.3, y: 192 }] },
  { leftTire: { x: 86.0, y: 195.0 }, rightTire: { x: 186.0, y: 199.0 }, frontTire: { x: 318.0, y: 189.0 }, leftLight: { x: 32, y: 129, w: 28, h: 13 }, rightLight: { x: 172, y: 129, w: 28, h: 13 }, roofLights: [{ x: 152.0, y: 31.0 }, { x: 228.0, y: 32.0 }], exhausts: [{ x: 136.0, y: 192 }] },
];

async function slicePoliceSheet(url: string, anchors: CarAnchors[]): Promise<CarSpriteSet> {
  const sheet = await loadImage(url);
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];

  for (let i = 0; i < POLICE_YAW_STEPS; i++) {
    const col = i % POLICE_SHEET_COLS;
    const row = Math.floor(i / POLICE_SHEET_COLS);

    const f0 = document.createElement('canvas');
    f0.width = POLICE_CANVAS_WIDTH;
    f0.height = POLICE_CANVAS_HEIGHT;
    const ctx = f0.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize police sprite 2D context');
    ctx.drawImage(
      sheet,
      col * POLICE_CANVAS_WIDTH,
      row * POLICE_CANVAS_HEIGHT,
      POLICE_CANVAS_WIDTH,
      POLICE_CANVAS_HEIGHT,
      0,
      0,
      POLICE_CANVAS_WIDTH,
      POLICE_CANVAS_HEIGHT,
    );

    const f1 = buildRollingWheelFrame(f0, anchors[i]);
    frames.push([f0, f1]);
  }

  return {
    count: POLICE_YAW_STEPS,
    maxYawRad: POLICE_MAX_YAW_RAD,
    frames,
    anchors,
  };
}

/** Loads the low-angle 80s Highway Patrol police cruiser sprite sheet (13 turn angles × 2 wheel frames) */
export function loadPoliceSpriteSet(): Promise<CarSpriteSet> {
  return slicePoliceSheet(policeSheetUrl, POLICE_ANCHORS);
}

/** Loads the ~12° elevated chase-cam Highway Patrol cruiser sprite sheet (for MED & HIGH camera modes) */
export function loadPoliceHighSpriteSet(): Promise<CarSpriteSet> {
  return slicePoliceSheet(policeHighSheetUrl, POLICE_HIGH_ANCHORS);
}
