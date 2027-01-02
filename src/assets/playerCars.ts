import type { CarSpriteSet } from './carSprite';
import type { CrashSpriteSet } from './heroCarCrashSprite';

export type PlayerCarId = 'beat' | 'roadster';

/** The cars on the Car Select screen, the standard one first */
export const PLAYER_CARS: ReadonlyArray<{ id: PlayerCarId; name: string }> = [
  { id: 'beat', name: 'BEAT GT' },
  { id: 'roadster', name: 'BEAT ROADSTER' },
];

/** All the art for one car, in its original red */
export interface PlayerCarArt {
  car: CarSpriteSet;
  roll: CrashSpriteSet;
  flip: CrashSpriteSet;
}
