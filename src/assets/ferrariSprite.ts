import ferrariSheetUrl from './ferrariSpriteSheet.webp';
import {
  CAR_CANVAS_HEIGHT,
  CAR_CANVAS_WIDTH,
  PLAYER_MAX_YAW_RAD,
  type CarAnchors,
  type CarSpriteSet,
} from './carSprite';

export const FERRARI_YAW_STEPS = 17;
const FERRARI_SHEET_COLS = 6;
/** Traffic uses the inner 13 turn angles (±31.5°), matching its narrower yaw range */
const TRAFFIC_SLICE_START = 2;
const TRAFFIC_SLICE_END = 15; // exclusive -> 13 frames (y02..y14)

/**
 * Exact 2D anchor positions (in 340×172 sprite coordinates) for every turn angle
 * of the Nano Banana 3 Ferrari Testarossa sprite sheet (y00 full left .. y08 straight .. y16 full right).
 */
const FERRARI_ANCHORS: CarAnchors[] = [
  { leftTire: { x: 123.6, y: 135.0 }, rightTire: { x: 275.3, y: 124.4 }, frontTire: { x: 48.8, y: 127.0 }, leftLight: { x: 136, y: 66, w: 47, h: 17 }, rightLight: { x: 255, y: 60, w: 41, h: 20 }, exhausts: [{ x: 172.6, y: 108.8 }, { x: 270.9, y: 102.8 }] },
  { leftTire: { x: 116.1, y: 135.1 }, rightTire: { x: 271.8, y: 125.1 }, frontTire: { x: 50.8, y: 126.0 }, leftLight: { x: 120, y: 64, w: 56, h: 19 }, rightLight: { x: 250, y: 61, w: 44, h: 20 }, exhausts: [{ x: 164.9, y: 109.7 }, { x: 266.1, y: 104.1 }] },
  { leftTire: { x: 110.2, y: 136.0 }, rightTire: { x: 269.3, y: 126.8 }, frontTire: { x: 50.9, y: 126.0 }, leftLight: { x: 122, y: 65, w: 50, h: 18 }, rightLight: { x: 248, y: 61, w: 43, h: 20 }, exhausts: [{ x: 158.5, y: 110.3 }, { x: 262.3, y: 105.0 }] },
  { leftTire: { x: 107.9, y: 134.7 }, rightTire: { x: 265.9, y: 127.4 }, frontTire: { x: 51.9, y: 126.0 }, leftLight: { x: 113, y: 66, w: 51, h: 17 }, rightLight: { x: 242, y: 62, w: 45, h: 17 }, exhausts: [{ x: 150.8, y: 110.0 }, { x: 257.0, y: 106.2 }] },
  { leftTire: { x: 104.4, y: 134.4 }, rightTire: { x: 261.5, y: 128.0 }, frontTire: { x: 53.0, y: 125.0 }, leftLight: { x: 106, y: 66, w: 51, h: 17 }, rightLight: { x: 237, y: 62, w: 47, h: 17 }, exhausts: [{ x: 143.3, y: 110.2 }, { x: 252.3, y: 106.9 }] },
  { leftTire: { x: 93.9, y: 134.2 }, rightTire: { x: 257.4, y: 129.6 }, frontTire: { x: 58.0, y: 126.0 }, leftLight: { x: 91, y: 66, w: 53, h: 17 }, rightLight: { x: 227, y: 64, w: 50, h: 20 }, exhausts: [{ x: 129.4, y: 110.2 }, { x: 243.1, y: 107.5 }] },
  { leftTire: { x: 85.5, y: 133.9 }, rightTire: { x: 254.2, y: 131.1 }, leftLight: { x: 84, y: 66, w: 52, h: 20 }, rightLight: { x: 222, y: 64, w: 51, h: 16 }, exhausts: [{ x: 121.5, y: 109.7 }, { x: 238.3, y: 108.3 }] },
  { leftTire: { x: 88.0, y: 132.4 }, rightTire: { x: 253.9, y: 131.5 }, leftLight: { x: 80, y: 65, w: 52, h: 16 }, rightLight: { x: 219, y: 65, w: 52, h: 16 }, exhausts: [{ x: 116.2, y: 109.4 }, { x: 234.0, y: 108.9 }] },
  { leftTire: { x: 83.8, y: 132.0 }, rightTire: { x: 254.5, y: 131.0 }, leftLight: { x: 73, y: 65, w: 53, h: 16 }, rightLight: { x: 214, y: 65, w: 54, h: 16 }, exhausts: [{ x: 109.9, y: 109.1 }, { x: 228.8, y: 109.1 }] },
  { leftTire: { x: 81.4, y: 130.5 }, rightTire: { x: 248.4, y: 133.4 }, leftLight: { x: 65, y: 65, w: 51, h: 16 }, rightLight: { x: 202, y: 65, w: 53, h: 20 }, exhausts: [{ x: 100.9, y: 108.8 }, { x: 217.4, y: 109.6 }] },
  { leftTire: { x: 83.4, y: 130.1 }, rightTire: { x: 249.4, y: 133.9 }, leftLight: { x: 64, y: 64, w: 51, h: 16 }, rightLight: { x: 200, y: 66, w: 53, h: 20 }, exhausts: [{ x: 98.7, y: 108.3 }, { x: 214.4, y: 109.7 }] },
  { leftTire: { x: 90.7, y: 129.7 }, rightTire: { x: 238.2, y: 134.1 }, frontTire: { x: 283.2, y: 125.0 }, leftLight: { x: 59, y: 64, w: 47, h: 20 }, rightLight: { x: 185, y: 66, w: 51, h: 17 }, exhausts: [{ x: 91.0, y: 107.4 }, { x: 198.4, y: 110.2 }] },
  { leftTire: { x: 72.7, y: 127.9 }, rightTire: { x: 225.4, y: 135.2 }, frontTire: { x: 287.8, y: 125.0 }, leftLight: { x: 51, y: 62, w: 46, h: 17 }, rightLight: { x: 174, y: 66, w: 49, h: 17 }, exhausts: [{ x: 81.2, y: 106.5 }, { x: 186.2, y: 110.1 }] },
  { leftTire: { x: 68.4, y: 125.2 }, rightTire: { x: 219.6, y: 135.4 }, frontTire: { x: 289.4, y: 126.0 }, leftLight: { x: 48, y: 62, w: 43, h: 17 }, rightLight: { x: 164, y: 66, w: 48, h: 17 }, exhausts: [{ x: 76.3, y: 105.4 }, { x: 176.5, y: 109.9 }] },
  { leftTire: { x: 64.5, y: 124.6 }, rightTire: { x: 209.8, y: 132.3 }, frontTire: { x: 289.2, y: 126.0 }, leftLight: { x: 44, y: 61, w: 41, h: 17 }, rightLight: { x: 156, y: 66, w: 47, h: 17 }, exhausts: [{ x: 69.8, y: 104.5 }, { x: 166.3, y: 109.5 }] },
  { leftTire: { x: 64.8, y: 124.0 }, rightTire: { x: 211.5, y: 134.6 }, frontTire: { x: 289.9, y: 126.0 }, leftLight: { x: 44, y: 60, w: 41, h: 17 }, rightLight: { x: 155, y: 66, w: 46, h: 18 }, exhausts: [{ x: 69.0, y: 103.3 }, { x: 164.2, y: 109.4 }] },
  { leftTire: { x: 61.3, y: 122.3 }, rightTire: { x: 206.0, y: 134.6 }, frontTire: { x: 290.8, y: 126.0 }, leftLight: { x: 42, y: 60, w: 38, h: 17 }, rightLight: { x: 148, y: 66, w: 46, h: 18 }, exhausts: [{ x: 64.9, y: 102.5 }, { x: 157.1, y: 109.1 }] },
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

// Read each yaw frame once at load time. Keep the glass mullions, spoiler and gaps
// transparent; only the narrow shoulder above the tail lamps takes a paint glint.
function reflectionMask(frame: HTMLCanvasElement, anchors: CarAnchors): HTMLCanvasElement {
  const height = Math.max(anchors.leftLight.y, anchors.rightLight.y);
  const mask = document.createElement('canvas');
  mask.width = frame.width;
  mask.height = height * 2;
  const ctx = mask.getContext('2d')!;
  const src = frame.getContext('2d')!.getImageData(0, 0, mask.width, height).data;
  const out = ctx.createImageData(mask.width, mask.height);
  const left = anchors.leftLight;
  const right = anchors.rightLight;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < mask.width; x++) {
      const i = (y * mask.width + x) * 4;
      if (src[i + 3] < 224) continue;
      const r = src[i], g = src[i + 1], b = src[i + 2];
      const glass = b > r * 1.25 && g > r * 1.12 && b > 75;
      const across = (x - left.x) / (right.x + right.w - left.x);
      const lampY = left.y + (right.y - left.y) * across;
      const shoulder = (across < 0.27 || across > 0.73) && y > lampY - 12 && y < lampY - 5
        && r > 145 && r > g * 1.35 && r > b * 1.1;
      if (!glass && !shoulder) continue;
      const alpha = glass ? 210 : 155;
      out.data.set([255, 80, 169, alpha], i);
      out.data.set([68, 235, 255, alpha], i + src.length);
    }
  }
  ctx.putImageData(out, 0, 0);
  return mask;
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
    reflectionMasks: frames.map(([frame], i) => reflectionMask(frame, FERRARI_ANCHORS[i])),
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
