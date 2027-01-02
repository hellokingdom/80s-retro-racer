import type { CarSpriteSet } from './carSprite';
import type { CrashSpriteSet } from './heroCarCrashSprite';

export type PlayerCarId = 'beat' | 'classic';

/** The cars on the Car Select screen, the standard one first */
export const PLAYER_CARS: ReadonlyArray<{ id: PlayerCarId; name: string }> = [
  { id: 'beat', name: 'BEAT GT' },
  { id: 'classic', name: 'CLASSIC 86' },
];

/** All the art for one car, in its original red */
export interface PlayerCarArt {
  car: CarSpriteSet;
  roll: CrashSpriteSet;
  flip: CrashSpriteSet;
}
