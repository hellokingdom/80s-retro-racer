import flipSheetUrl from './classicCarFlipSheet.webp';
import rollSheetUrl from './classicCarRollSheet.webp';
import sheetUrl from './classicCarSheet.webp';
import type { CarAnchors } from './carSprite';
import { sliceCrashSheet } from './heroCarCrashSprite';
import { loadCarSheet } from './heroCarSprite';
import type { PlayerCarArt } from './playerCars';

/** Anchors in 340×172 sprite coordinates for every turn angle */
const ANCHORS: CarAnchors[] = [
  { leftTire: { x: 103.0, y: 139.0 }, rightTire: { x: 291.9, y: 120.0 }, frontTire: { x: 40.0, y: 105.0 }, leftLight: { x: 138, y: 71, w: 26, h: 21 }, rightLight: { x: 277, y: 59, w: 23, h: 20 }, exhausts: [{ x: 174.6, y: 114.4 }, { x: 274.3, y: 105.5 }] },
  { leftTire: { x: 96.0, y: 139.0 }, rightTire: { x: 286.6, y: 122.0 }, frontTire: { x: 41.0, y: 105.0 }, leftLight: { x: 127, y: 71, w: 29, h: 21 }, rightLight: { x: 271, y: 60, w: 24, h: 20 }, exhausts: [{ x: 164.3, y: 115.7 }, { x: 268.0, y: 106.2 }] },
  { leftTire: { x: 93.0, y: 139.0 }, rightTire: { x: 285.6, y: 123.0 }, frontTire: { x: 42.0, y: 105.0 }, leftLight: { x: 124, y: 71, w: 26, h: 21 }, rightLight: { x: 270, y: 61, w: 24, h: 20 }, exhausts: [{ x: 160.5, y: 115.1 }, { x: 265.5, y: 107.9 }] },
  { leftTire: { x: 87.0, y: 139.0 }, rightTire: { x: 282.9, y: 125.0 }, frontTire: { x: 42.0, y: 105.0 }, leftLight: { x: 115, y: 71, w: 30, h: 21 }, rightLight: { x: 266, y: 62, w: 26, h: 20 }, exhausts: [{ x: 152.1, y: 115.2 }, { x: 260.6, y: 109.1 }] },
  { leftTire: { x: 81.0, y: 138.0 }, rightTire: { x: 275.4, y: 126.0 }, frontTire: { x: 43.0, y: 105.0 }, leftLight: { x: 109, y: 71, w: 34, h: 20 }, rightLight: { x: 252, y: 63, w: 36, h: 20 }, exhausts: [{ x: 144.3, y: 115.3 }, { x: 254.8, y: 109.6 }] },
  { leftTire: { x: 72.0, y: 138.0 }, rightTire: { x: 265.1, y: 128.0 }, frontTire: { x: 47.0, y: 104.0 }, leftLight: { x: 93, y: 70, w: 28, h: 21 }, rightLight: { x: 241, y: 64, w: 37, h: 20 }, exhausts: [{ x: 128.3, y: 115.3 }, { x: 243.8, y: 110.3 }] },
  { leftTire: { x: 95.5, y: 135.0 }, rightTire: { x: 266.2, y: 129.0 }, leftLight: { x: 86, y: 68, w: 38, h: 21 }, rightLight: { x: 248, y: 65, w: 28, h: 20 }, exhausts: [{ x: 122.0, y: 113.2 }, { x: 241.2, y: 111.1 }] },
  { leftTire: { x: 87.0, y: 134.0 }, rightTire: { x: 261.2, y: 131.0 }, leftLight: { x: 80, y: 68, w: 28, h: 20 }, rightLight: { x: 243, y: 67, w: 28, h: 19 }, exhausts: [{ x: 116.0, y: 112.3 }, { x: 234.5, y: 112.6 }] },
  { leftTire: { x: 81.2, y: 132.0 }, rightTire: { x: 258.0, y: 132.0 }, leftLight: { x: 74, y: 66, w: 29, h: 21 }, rightLight: { x: 228, y: 66, w: 40, h: 21 }, exhausts: [{ x: 111.3, y: 112.3 }, { x: 231.3, y: 111.9 }] },
  { leftTire: { x: 76.5, y: 131.0 }, rightTire: { x: 247.2, y: 135.0 }, leftLight: { x: 67, y: 66, w: 27, h: 20 }, rightLight: { x: 218, y: 68, w: 39, h: 21 }, exhausts: [{ x: 101.4, y: 111.1 }, { x: 219.6, y: 113.0 }] },
  { leftTire: { x: 74.1, y: 129.0 }, rightTire: { x: 246.8, y: 135.0 }, leftLight: { x: 65, y: 71, w: 26, h: 14 }, rightLight: { x: 225, y: 69, w: 29, h: 20 }, exhausts: [{ x: 98.2, y: 112.9 }, { x: 215.8, y: 112.5 }] },
  { leftTire: { x: 67.4, y: 127.0 }, rightTire: { x: 260.0, y: 138.0 }, frontTire: { x: 296.0, y: 104.0 }, leftLight: { x: 59, y: 64, w: 24, h: 20 }, rightLight: { x: 207, y: 70, w: 28, h: 21 }, exhausts: [{ x: 88.8, y: 110.6 }, { x: 200.1, y: 114.5 }] },
  { leftTire: { x: 58.5, y: 123.0 }, rightTire: { x: 250.0, y: 137.0 }, frontTire: { x: 298.0, y: 102.0 }, leftLight: { x: 48, y: 62, w: 30, h: 19 }, rightLight: { x: 193, y: 70, w: 30, h: 21 }, exhausts: [{ x: 78.1, y: 107.7 }, { x: 184.9, y: 114.7 }] },
  { leftTire: { x: 53.8, y: 122.0 }, rightTire: { x: 241.0, y: 137.0 }, frontTire: { x: 300.0, y: 103.0 }, leftLight: { x: 44, y: 61, w: 28, h: 19 }, rightLight: { x: 182, y: 71, w: 29, h: 20 }, exhausts: [{ x: 73.1, y: 106.6 }, { x: 173.4, y: 114.6 }] },
  { leftTire: { x: 52.2, y: 120.0 }, rightTire: { x: 235.0, y: 138.0 }, frontTire: { x: 300.0, y: 104.0 }, leftLight: { x: 41, y: 60, w: 32, h: 20 }, rightLight: { x: 175, y: 72, w: 29, h: 19 }, exhausts: [{ x: 68.5, y: 105.1 }, { x: 165.9, y: 114.6 }] },
  { leftTire: { x: 51.5, y: 120.0 }, rightTire: { x: 233.0, y: 138.0 }, frontTire: { x: 300.0, y: 104.0 }, leftLight: { x: 40, y: 59, w: 33, h: 20 }, rightLight: { x: 169, y: 71, w: 32, h: 21 }, exhausts: [{ x: 66.4, y: 104.4 }, { x: 163.0, y: 114.8 }] },
  { leftTire: { x: 45.7, y: 117.0 }, rightTire: { x: 228.0, y: 138.0 }, frontTire: { x: 301.0, y: 105.0 }, leftLight: { x: 38, y: 58, w: 22, h: 19 }, rightLight: { x: 165, y: 71, w: 28, h: 20 }, exhausts: [{ x: 62.1, y: 103.9 }, { x: 155.7, y: 114.0 }] },
];

const ROLL = {
  height: 240,
  pivotY: 124,
  tirePlaneY: 173,
  frameAnglesDeg: [0, 18, 36, 78, 106, 122, 180, 198, 214, 258, 286, 336],
  frameHeights: [101, 124, 157, 173, 173, 177, 103, 126, 143, 169, 172, 137],
};

const FLIP = {
  height: 240,
  pivotY: 124,
  tirePlaneY: 180,
  frameAnglesDeg: [0, 22, 50, 78, 96, 162, 195, 228, 260, 286, 315, 340],
  frameHeights: [113, 132, 169, 211, 230, 157, 180, 219, 230, 229, 214, 169],
};

/** Loads the game's first car. Its art has no marked tail-light pixels (see CarSpriteSet.boxedLamps) */
export async function loadClassicCar(): Promise<PlayerCarArt> {
  const [car, roll, flip] = await Promise.all([
    loadCarSheet(sheetUrl, ANCHORS),
    sliceCrashSheet(rollSheetUrl, ROLL),
    sliceCrashSheet(flipSheetUrl, FLIP),
  ]);
  const boxedLamps = true;
  return {
    car: { ...car, boxedLamps },
    roll: { ...roll, boxedLamps },
    flip: { ...flip, boxedLamps },
  };
}
