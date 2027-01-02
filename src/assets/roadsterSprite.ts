import { CAR_CANVAS_WIDTH, LAMP_ALPHA, type CarAnchors } from './carSprite';
import type { CarWheels } from './carWheels';
import { sliceCrashSheet } from './heroCarCrashSprite';
import { loadCarSheet } from './heroCarSprite';
import type { PlayerCarArt } from './playerCars';
import { ROADSTER_ANCHORS, ROADSTER_FLIP, ROADSTER_ROLL, ROADSTER_TURN } from './roadsterData';
import flipUrl from './roadsterFlipSheet.webp';
import rollUrl from './roadsterRollSheet.webp';
import sheetUrl from './roadsterSheet.webp';

type Rims = NonNullable<CarWheels['rims'][number]>;

/** The rims in each left turn, sharpest first. Measured by eye from roadsterSheet.webp: measure again if its cars move */
const LEFT_RIMS: Rims[] = [
  [[109.2, 108, -8.48, -3.38, 0.6, 25.78], [40.3, 80.5, -6.46, -2.58, 0.69, 20.34]],
  [[104, 108, -7.79, -3.53, 0.45, 25.76], [42.2, 80, -5.88, -2.67, 0.44, 20.33]],
  [[99.5, 107.5, -7.19, -3.6, 0.41, 25.75], [44.2, 79.8, -5.09, -2.55, 0.39, 20.84]],
  [[93.3, 106.5, -6.49, -3.8, 0.35, 25.72], [45.5, 78.5, -4.37, -2.56, 0.48, 21.35]],
  [[89, 105.5, -5.99, -4.11, 0.25, 25.67], [48.2, 77.5, -3.57, -2.45, 0.5, 21.36]],
  [[75.5, 105, -3.99, -4.88, 0.27, 26.05], [51.8, 76, -2.47, -3.03, 0.36, 21.79]],
  [[73.2, 103, -2.4, -3.5, 0.69, 26.77], [54, 75, -1.88, -2.74, 0.27, 21.83]],
  [[70.5, 103, -1.92, -3.67, 0.54, 26.75], [55.8, 75, -1.68, -3.2, 0.26, 21.77]],
];

/** The right turns are the left ones mirrored */
const flipRim = ([x, y, ux, uy, vx, vy]: Rims[0]): Rims[0] => [CAR_CANVAS_WIDTH - x, y, -ux, uy, -vx, vy];
const RIMS = ROADSTER_ANCHORS.map((_, i): Rims | undefined => {
  const mirrored = LEFT_RIMS[ROADSTER_ANCHORS.length - 1 - i];
  return LEFT_RIMS[i] ?? (mirrored && [flipRim(mirrored[0]), flipRim(mirrored[1])]);
});

/** A tail lamp with the brakes on: its orange outline burns white hot, the rest of it glows red */
function litLamp(frame: HTMLCanvasElement, { x, y, w, h }: CarAnchors['leftLight']): HTMLCanvasElement {
  const lamp = document.createElement('canvas');
  lamp.width = w;
  lamp.height = h;
  const pixels = frame.getContext('2d', { willReadFrequently: true })!.getImageData(x, y, w, h);
  const d = pixels.data;
  for (let p = 0; p < d.length; p += 4) {
    const heat = Math.min(1, d[p + 1] / 150);
    d.set(d[p + 3] === LAMP_ALPHA ? [225 + 30 * heat, 20 + 225 * heat, 45 + 135 * heat, 255] : [0, 0, 0, 0], p);
  }
  lamp.getContext('2d')!.putImageData(pixels, 0, 0);
  return lamp;
}

/** Loads the convertible's sprites */
export async function loadRoadster(): Promise<PlayerCarArt> {
  const [car, roll, flip] = await Promise.all([
    loadCarSheet(sheetUrl, ROADSTER_ANCHORS, RIMS),
    sliceCrashSheet(rollUrl, ROADSTER_ROLL),
    sliceCrashSheet(flipUrl, ROADSTER_FLIP),
  ]);
  const litLamps = car.frames.map(([frame], i): [HTMLCanvasElement, HTMLCanvasElement] => [
    litLamp(frame, car.anchors[i].leftLight),
    litLamp(frame, car.anchors[i].rightLight),
  ]);
  return { car: { ...car, turn: ROADSTER_TURN, litLamps }, roll, flip };
}
