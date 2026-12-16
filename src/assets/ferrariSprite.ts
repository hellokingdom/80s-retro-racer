import ferrariSheetUrl from './ferrariSpriteSheet.webp';
import {
  CAR_CANVAS_HEIGHT,
  CAR_CANVAS_WIDTH,
  PLAYER_MAX_YAW_RAD,
  type CarAnchors,
  type CarSpriteSet,
} from './carSprite';

export const FERRARI_YAW_STEPS = 21;
const FERRARI_SHEET_COLS = 7;
/** Traffic uses the inner 15 turn angles (±29.4°), matching its narrower yaw range */
const TRAFFIC_SLICE_START = 3;
const TRAFFIC_SLICE_END = 18; // exclusive -> 15 frames (y03..y17)

/**
 * Exact 2D anchor positions (in 340×172 sprite coordinates) for every turn angle
 * of the Nano Banana 3 Ferrari Testarossa sprite sheet (y00 full left .. y10 straight .. y20 full right).
 */
const FERRARI_ANCHORS: CarAnchors[] = [
  { leftTire: { x: 129.6, y: 133 }, rightTire: { x: 275.9, y: 128 }, leftLight: { x: 149, y: 66, w: 44, h: 16 }, rightLight: { x: 262, y: 64, w: 38, h: 19 }, exhausts: [{ x: 183.2, y: 109 }, { x: 275, y: 106.4 }] },
  { leftTire: { x: 125.3, y: 133 }, rightTire: { x: 276.9, y: 128 }, leftLight: { x: 143, y: 66, w: 46, h: 16 }, rightLight: { x: 260, y: 65, w: 40, h: 19 }, exhausts: [{ x: 178.3, y: 109 }, { x: 273.8, y: 106.8 }] },
  { leftTire: { x: 123, y: 133 }, rightTire: { x: 275, y: 129 }, leftLight: { x: 138, y: 66, w: 47, h: 16 }, rightLight: { x: 257, y: 65, w: 41, h: 19 }, exhausts: [{ x: 173.1, y: 108.9 }, { x: 271.6, y: 107.2 }] },
  { leftTire: { x: 115.6, y: 133 }, rightTire: { x: 271.5, y: 129 }, leftLight: { x: 122, y: 64, w: 56, h: 18 }, rightLight: { x: 252, y: 65, w: 44, h: 19 }, exhausts: [{ x: 165.3, y: 109.5 }, { x: 266.6, y: 107.8 }] },
  { leftTire: { x: 109.7, y: 134 }, rightTire: { x: 269, y: 130 }, leftLight: { x: 123, y: 65, w: 50, h: 17 }, rightLight: { x: 249, y: 65, w: 43, h: 19 }, exhausts: [{ x: 158.8, y: 109.9 }, { x: 262.7, y: 108 }] },
  { leftTire: { x: 107.5, y: 133 }, rightTire: { x: 265.7, y: 130 }, leftLight: { x: 114, y: 66, w: 51, h: 16 }, rightLight: { x: 243, y: 65, w: 45, h: 16 }, exhausts: [{ x: 151.1, y: 109.5 }, { x: 257.3, y: 108.6 }] },
  { leftTire: { x: 104.1, y: 133 }, rightTire: { x: 261.3, y: 130 }, leftLight: { x: 107, y: 66, w: 51, h: 16 }, rightLight: { x: 238, y: 65, w: 47, h: 16 }, exhausts: [{ x: 143.5, y: 109.6 }, { x: 252.6, y: 108.7 }] },
  { leftTire: { x: 93.7, y: 133 }, rightTire: { x: 257.2, y: 131 }, leftLight: { x: 92, y: 66, w: 53, h: 16 }, rightLight: { x: 228, y: 65, w: 50, h: 20 }, exhausts: [{ x: 129.6, y: 109.5 }, { x: 243.3, y: 108.7 }] },
  { leftTire: { x: 85.4, y: 133 }, rightTire: { x: 254.1, y: 132 }, leftLight: { x: 85, y: 65, w: 52, h: 20 }, rightLight: { x: 223, y: 65, w: 51, h: 16 }, exhausts: [{ x: 121.6, y: 109.2 }, { x: 238.4, y: 109 }] },
  { leftTire: { x: 87.9, y: 132 }, rightTire: { x: 253.8, y: 132 }, leftLight: { x: 80, y: 65, w: 52, h: 16 }, rightLight: { x: 219, y: 65, w: 52, h: 16 }, exhausts: [{ x: 116.3, y: 109.1 }, { x: 234.1, y: 109.2 }] },
  { leftTire: { x: 83.8, y: 132 }, rightTire: { x: 254.5, y: 131 }, leftLight: { x: 73, y: 65, w: 53, h: 16 }, rightLight: { x: 214, y: 65, w: 54, h: 16 }, exhausts: [{ x: 109.9, y: 109.1 }, { x: 228.8, y: 109.1 }] },
  { leftTire: { x: 81.5, y: 131 }, rightTire: { x: 248.5, y: 133 }, leftLight: { x: 65, y: 65, w: 51, h: 16 }, rightLight: { x: 202, y: 65, w: 53, h: 20 }, exhausts: [{ x: 100.8, y: 109.2 }, { x: 217.3, y: 109.3 }] },
  { leftTire: { x: 83.5, y: 131 }, rightTire: { x: 249.5, y: 133 }, leftLight: { x: 63, y: 65, w: 51, h: 16 }, rightLight: { x: 199, y: 65, w: 53, h: 20 }, exhausts: [{ x: 98.6, y: 109.1 }, { x: 214.3, y: 109.2 }] },
  { leftTire: { x: 90.9, y: 131 }, rightTire: { x: 238.4, y: 133 }, leftLight: { x: 58, y: 65, w: 47, h: 20 }, rightLight: { x: 184, y: 66, w: 51, h: 16 }, exhausts: [{ x: 90.8, y: 108.7 }, { x: 198.2, y: 109.7 }] },
  { leftTire: { x: 72.9, y: 130 }, rightTire: { x: 225.7, y: 134 }, leftLight: { x: 50, y: 65, w: 46, h: 16 }, rightLight: { x: 173, y: 66, w: 49, h: 16 }, exhausts: [{ x: 80.9, y: 108.4 }, { x: 186, y: 109.7 }] },
  { leftTire: { x: 68.6, y: 128 }, rightTire: { x: 220, y: 134 }, leftLight: { x: 47, y: 65, w: 43, h: 16 }, rightLight: { x: 163, y: 66, w: 48, h: 16 }, exhausts: [{ x: 75.9, y: 108 }, { x: 176.2, y: 109.7 }] },
  { leftTire: { x: 64.7, y: 128 }, rightTire: { x: 210.2, y: 131 }, leftLight: { x: 42, y: 65, w: 41, h: 16 }, rightLight: { x: 154, y: 66, w: 47, h: 16 }, exhausts: [{ x: 69.3, y: 107.8 }, { x: 166, y: 109.6 }] },
  { leftTire: { x: 65, y: 128 }, rightTire: { x: 212, y: 133 }, leftLight: { x: 42, y: 65, w: 41, h: 16 }, rightLight: { x: 153, y: 66, w: 46, h: 17 }, exhausts: [{ x: 68.4, y: 107.2 }, { x: 163.8, y: 109.6 }] },
  { leftTire: { x: 61.5, y: 127 }, rightTire: { x: 206.6, y: 133 }, leftLight: { x: 40, y: 65, w: 38, h: 16 }, rightLight: { x: 146, y: 66, w: 46, h: 17 }, exhausts: [{ x: 64.2, y: 107.1 }, { x: 156.6, y: 109.7 }] },
  { leftTire: { x: 61.1, y: 128 }, rightTire: { x: 202.4, y: 133 }, leftLight: { x: 40, y: 65, w: 36, h: 15 }, rightLight: { x: 141, y: 66, w: 44, h: 17 }, exhausts: [{ x: 62, y: 106.7 }, { x: 150.5, y: 109.5 }] },
  { leftTire: { x: 57.9, y: 127 }, rightTire: { x: 193.5, y: 133 }, leftLight: { x: 36, y: 64, w: 35, h: 16 }, rightLight: { x: 132, y: 66, w: 42, h: 19 }, exhausts: [{ x: 57.6, y: 106.3 }, { x: 140.1, y: 109.3 }] },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load car sprite sheet: ${url}`));
    img.src = url;
  });
}

/**
 * Produces the second rolling wheel frame by subtly shifting the horizontal tread
 * pixels inside the rear rubber tire zones downward by 2px.
 */
function buildRollingWheelFrame(src: HTMLCanvasElement, anchors: CarAnchors): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create Ferrari wheel frame 2D context');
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
    return r < 85 && g < 85 && b < 105 && Math.abs(r - g) < 16;
  };

  const exY = Math.round(Math.max(anchors.exhausts[0].y, anchors.exhausts[1].y));
  for (const tire of [anchors.leftTire, anchors.rightTire]) {
    const tx = Math.round(tire.x);
    const ty = Math.round(tire.y);
    const x0 = Math.max(0, tx - 22);
    const x1 = Math.min(w - 1, tx + 22);
    const y0 = Math.max(exY + 3, ty - 14);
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

/** Loads the Nano Banana 3 Ferrari sprite sheet and slices all 21 turn angles × 2 wheel frames */
export async function loadFerrariSpriteSet(): Promise<CarSpriteSet> {
  const sheet = await loadImage(ferrariSheetUrl);
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];

  for (let i = 0; i < FERRARI_YAW_STEPS; i++) {
    const col = i % FERRARI_SHEET_COLS;
    const row = Math.floor(i / FERRARI_SHEET_COLS);

    const f0 = document.createElement('canvas');
    f0.width = CAR_CANVAS_WIDTH;
    f0.height = CAR_CANVAS_HEIGHT;
    const ctx = f0.getContext('2d');
    if (!ctx) throw new Error('Could not initialize Ferrari sprite 2D context');
    ctx.drawImage(
      sheet,
      col * CAR_CANVAS_WIDTH,
      row * CAR_CANVAS_HEIGHT,
      CAR_CANVAS_WIDTH,
      CAR_CANVAS_HEIGHT,
      0,
      0,
      CAR_CANVAS_WIDTH,
      CAR_CANVAS_HEIGHT,
    );

    const f1 = buildRollingWheelFrame(f0, FERRARI_ANCHORS[i]);
    frames.push([f0, f1]);
  }

  return {
    count: FERRARI_YAW_STEPS,
    maxYawRad: PLAYER_MAX_YAW_RAD,
    frames,
    anchors: FERRARI_ANCHORS,
  };
}

/** Slices the inner yaw range for traffic Ferraris so they reuse the same sprite art */
export function sliceTrafficFerrariSpriteSet(full: CarSpriteSet): CarSpriteSet {
  const halfFull = (full.count - 1) / 2;
  const halfSlice = (TRAFFIC_SLICE_END - TRAFFIC_SLICE_START - 1) / 2;
  return {
    count: TRAFFIC_SLICE_END - TRAFFIC_SLICE_START,
    maxYawRad: full.maxYawRad * (halfSlice / halfFull),
    frames: full.frames.slice(TRAFFIC_SLICE_START, TRAFFIC_SLICE_END),
    anchors: full.anchors.slice(TRAFFIC_SLICE_START, TRAFFIC_SLICE_END),
  };
}
