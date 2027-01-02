import type { GpuContext } from '../engine/pixiContext';
import danUrl from '../assets/menu/driverDan.webp';
import ellaUrl from '../assets/menu/driverElla.webp';
import georgeUrl from '../assets/menu/driverGeorge.webp';

export type DriverId = 'dan' | 'ella' | 'george';

/** What makes racing as them different. The par driver never has one, so medals ask the same of everyone */
export interface Perk {
  name: string;
  does: string;
  /** How much wider the beat's timing is */
  beat?: number;
  /** How much more boost a close call gives */
  closeCall?: number;
  /** How much harder the car pulls */
  pull?: number;
}

export interface Driver {
  id: DriverId;
  name: string;
  /** What CHARACTER SELECT says about them */
  facts: ReadonlyArray<readonly [string, string]>;
  profile: readonly string[];
  perk: Perk;
  /** Their colour, for their nameplate */
  colour: string;
}

/** Who you can race as, the standard one first */
export const DRIVERS: readonly Driver[] = [
  {
    id: 'dan',
    name: 'DISCO DAN',
    facts: [['STYLE', 'SMOOTH AND LOUD'], ['HOME', 'NORFOLK'], ['WEARS', 'LASER SHADES']],
    profile: ['NEVER SKIPS A BEAT.', 'THE SHADES STAY ON,', 'EVEN IN THE TUNNELS.'],
    perk: { name: 'IN THE POCKET', does: 'MORE TIME TO HIT THE BEAT', beat: 1.4 },
    colour: '#54e6ff',
  },
  {
    id: 'ella',
    name: 'ELECTRIC ELLA',
    facts: [['STYLE', 'FAST AND FEARLESS'], ['HOME', 'MAYFAIR'], ['WEARS', 'GOLD SHADES']],
    profile: ['RUNS ON SUNSHINE', 'AND SYNTHS. BLINK AND', 'YOU MISS THE OVERTAKE.'],
    perk: { name: 'THREAD THE NEEDLE', does: 'CLOSE CALLS BOOST FOR LONGER', closeCall: 1.6 },
    colour: '#ff6fc0',
  },
  {
    id: 'george',
    name: 'GROOVY GEORGE',
    facts: [['STYLE', 'ALL GAME, ALL GROOVE'], ['HOME', 'LEEDS'], ['WEARS', 'THE HOME SHIRT']],
    profile: ['SPORT ALL DAY, BEATS', 'ALL NIGHT. EVERY RACE', 'IS A CUP FINAL.'],
    perk: { name: 'KICK OFF', does: 'QUICKER TO GET UP TO SPEED', pull: 1.35 },
    colour: '#ffb02e',
  },
];

/** Who's chosen, and (on CHARACTER SELECT) when that last changed and which way they came from */
export const driverView = { id: DRIVERS[0].id as DriverId, at: -10, dir: 1 };

export const driverById = (id: DriverId): Driver => DRIVERS.find((d) => d.id === id) ?? DRIVERS[0];

/** Poses on each sheet, three across and two down (made by tools/menu/drivers.py) */
export const POSE = { ready: 0, point: 1, helmet: 2, cheer: 3, cool: 4, gutted: 5 } as const;
export type Pose = (typeof POSE)[keyof typeof POSE];
/** A pose's place on the sheet: its chest is in the middle, its feet `feet` down, and it's about `tall` high */
export const CELL = { w: 540, h: 660, feet: 652, tall: 640 };

const sheets = new Map<DriverId, HTMLImageElement>();
export const driverSheet = (id: DriverId): HTMLImageElement | null => sheets.get(id) ?? null;

/** Fetches the characters' pictures. Without them (a failed download) the game just doesn't show them */
export async function loadDrivers(): Promise<void> {
  await Promise.all(
    (Object.entries({ dan: danUrl, ella: ellaUrl, george: georgeUrl }) as Array<[DriverId, string]>).map(async ([id, url]) => {
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
        sheets.set(id, img);
      } catch (error) {
        console.warn('Could not load a character', error);
      }
    }),
  );
}

export const poseCorner = (pose: Pose): { x: number; y: number } => ({ x: (pose % 3) * CELL.w, y: Math.floor(pose / 3) * CELL.h });

/** A character standing at x, y, `height` tall (`stretch` makes them taller and thinner) */
export function drawDriver(ctx: GpuContext, id: DriverId, pose: Pose, x: number, y: number, height: number, stretch = 1): void {
  const sheet = driverSheet(id);
  if (!sheet) return;
  const from = poseCorner(pose);
  const k = height / CELL.tall;
  const w = (CELL.w * k) / stretch;
  ctx.drawImage(sheet, from.x, from.y, CELL.w, CELL.h, x - w / 2, y - CELL.feet * k * stretch, w, CELL.h * k * stretch);
}
