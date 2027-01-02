import heroCarSheetUrl from './heroCarSheet.webp';
import { HERO_CAR_ANCHORS, HERO_CAR_TURN } from './heroCarData';
import { HERO_CAR_RIMS, fitWheels, type CarWheels } from './carWheels';
import {
  CAR_CANVAS_HEIGHT,
  CAR_CANVAS_WIDTH,
  PLAYER_MAX_YAW_RAD,
  type CarAnchors,
  type CarSpriteSet,
} from './carSprite';

const HERO_CAR_SHEET_COLS = 6;
/** Traffic turns less far, so it goes without this many of the sharpest angles each side */
const TRAFFIC_SKIPS = 2;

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
  if (!ctx) throw new Error('Could not create car wheel frame 2D context');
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
  const ctx = mask.getContext('2d', { willReadFrequently: true })!;
  const src = frame.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, mask.width, height).data;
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

/** Share of the car's height, from the ground up, that a beat line lights */
const LIGHT_HEIGHT = 0.2;

/** Coloured light on the car (see CarSpriteSet.lightMasks) */
function lightMask(frame: HTMLCanvasElement): HTMLCanvasElement {
  const { width, height } = frame;
  const mask = document.createElement('canvas');
  mask.width = width;
  mask.height = height * 4;
  const ctx = mask.getContext('2d', { willReadFrequently: true })!;
  const src = frame.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height).data;
  const out = ctx.createImageData(width, height * 4);
  // The car's top and bottom rows in this frame
  let top = height;
  let bottom = 0;
  for (let i = 3; i < src.length; i += 4) {
    if (src[i] < 128) continue;
    const y = Math.floor(i / 4 / width);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const reach = (bottom - top) * LIGHT_HEIGHT;
  for (let i = 0; i < src.length; i += 4) {
    const y = Math.floor(i / 4 / width);
    const bright = Math.max(src[i], src[i + 1], src[i + 2]) / 255;
    // Lamplight falls from above: strongest on the roof and wing, weak down by the tyres
    const down = Math.min(1, Math.max(0, (y - top) / (bottom - top)));
    const fromAbove = src[i + 3] * (0.2 + 0.8 * bright) * (1 - 0.7 * down);
    out.data.set([255, 150, 210, fromAbove], i + src.length * 2);
    out.data.set([255, 176, 64, fromAbove], i + src.length * 3);
    // Beat lines light it from below: full at the ground, fading out upwards
    const up = (bottom - y) / reach; // 0 at the ground, 1 where the light ends
    if (up >= 1) continue;
    const shade = 0.55 + 0.45 * bright;
    const alpha = src[i + 3] * shade * Math.min(1, (1 - up) * 2);
    out.data.set([255, 42, 133, alpha], i);
    // Bluer than the cyan beat line: over red paint, true cyan fades through grey, this through violet
    out.data.set([24, 120, 255, alpha], i + src.length);
  }
  ctx.putImageData(out, 0, 0);
  return mask;
}

/** Cuts a car's sheet of turn angles (as many as there are anchors), six to a row, into sprites */
export async function loadCarSheet(url: string, anchors: CarAnchors[], rims?: CarWheels['rims']): Promise<CarSpriteSet> {
  const sheet = await loadImage(url);
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];

  for (let i = 0; i < anchors.length; i++) {
    const col = i % HERO_CAR_SHEET_COLS;
    const row = Math.floor(i / HERO_CAR_SHEET_COLS);

    const f0 = document.createElement('canvas');
    f0.width = CAR_CANVAS_WIDTH;
    f0.height = CAR_CANVAS_HEIGHT;
    const ctx = f0.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize car sprite 2D context');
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

    const f1 = buildRollingWheelFrame(f0, anchors[i]);
    frames.push([f0, f1]);
  }

  const wheels = rims && fitWheels(frames, anchors, rims);

  return {
    count: anchors.length,
    maxYawRad: PLAYER_MAX_YAW_RAD,
    frames,
    anchors,
    wheels,
    reflectionMasks: frames.map(([frame], i) => reflectionMask(frame, anchors[i])),
    lightMasks: frames.map(([frame]) => lightMask(frame)),
  };
}

/** Loads the sprite sheet of the player's car (21 turn angles × 2 wheel frames) */
export async function loadHeroCarSpriteSet(): Promise<CarSpriteSet> {
  return { ...(await loadCarSheet(heroCarSheetUrl, HERO_CAR_ANCHORS, HERO_CAR_RIMS)), turn: HERO_CAR_TURN };
}

/** Slices the inner yaw range for traffic cars so they reuse the same sprite art */
export function sliceTrafficCarSpriteSet(full: CarSpriteSet): CarSpriteSet {
  const end = full.count - TRAFFIC_SKIPS;
  return {
    count: end - TRAFFIC_SKIPS,
    maxYawRad: full.maxYawRad * (1 - (2 * TRAFFIC_SKIPS) / (full.count - 1)),
    frames: full.frames.slice(TRAFFIC_SKIPS, end),
    anchors: full.anchors.slice(TRAFFIC_SKIPS, end),
  };
}
