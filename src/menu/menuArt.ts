import { PLAYER_CAR_PAINTS, type CarSpriteSet, type PlayerCarPaint, buildPaintLut, isCarBodyRedPixel } from '../assets/carSprite';
import type { PlayerCarId } from '../assets/playerCars';
import gtUrl from '../assets/menu/gtFront.webp';
import logoUrl from '../assets/menu/logo.webp';
import roadUrl from '../assets/menu/road.webp';
import roadsterUrl from '../assets/menu/roadsterFront.webp';

/** The menus' pictures (made by tools/menu/cut.py) */
export interface MenuArt {
  road: HTMLCanvasElement;
  logo: HTMLCanvasElement;
  /** The front of each car, in red */
  cars: Record<PlayerCarId, HTMLCanvasElement>;
}

let art: MenuArt | null = null;
export const menuArt = (): MenuArt | null => art;

async function load(url: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext('2d', { willReadFrequently: true })!.drawImage(img, 0, 0);
  return c;
}

/** Fetches the menus' pictures; without them (a failed download) the menus still work, on a plain background */
export async function loadMenuArt(): Promise<void> {
  try {
    const [road, logo, beat, roadster] = await Promise.all([roadUrl, logoUrl, gtUrl, roadsterUrl].map(load));
    art = { road, logo, cars: { beat, roadster } };
  } catch (error) {
    console.warn('Could not load the menu pictures', error);
  }
}

const fronts = new Map<string, HTMLCanvasElement>();

/** The front of a car in one of the paints */
export function carFront(car: PlayerCarId, paint: PlayerCarPaint): HTMLCanvasElement | null {
  const base = art?.cars[car];
  if (!base || paint.original) return base ?? null;
  const key = `${car}|${paint.id}`;
  let c = fronts.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = base.width;
  c.height = base.height;
  const pixels = base.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
  const d = pixels.data;
  const lut = buildPaintLut(paint);
  for (let p = 0; p < d.length; p += 4) {
    if (d[p + 3] === 0 || !isCarBodyRedPixel(d[p], d[p + 1], d[p + 2])) continue;
    const tone = Math.min(510, d[p] + d[p + 1]) * 3;
    d[p] = lut[tone];
    d[p + 1] = lut[tone + 1];
    d[p + 2] = lut[tone + 2];
  }
  c.getContext('2d')!.putImageData(pixels, 0, 0);
  fronts.set(key, c);
  return c;
}

/** What the menus show: the car and paint chosen, and (on car select) the last change, for its animation */
export const menuView = {
  car: 'beat' as PlayerCarId,
  paint: PLAYER_CAR_PAINTS[0] as PlayerCarPaint,
  /** When the car and the paint last changed (seconds, as state.time), and which way the car went */
  carAt: -10,
  paintAt: -10,
  carDir: 1,
  /** The car from behind, as in the race (null until its art has loaded) */
  rear: (_car: PlayerCarId): CarSpriteSet | null => null,
};
