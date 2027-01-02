import { DRIVERS, type DriverId } from '../menu/drivers';
import { playVocalCallout } from './sfx';

/** After the announcer calls a driver's name, when they answer */
const REPLY_MS = 1550;

let reply: ReturnType<typeof setTimeout> | null = null;
/** How many times each has been picked, so what you hear takes turns */
const picks = new Map<DriverId, number>(DRIVERS.map((d) => [d.id, 0]));

/** Nothing more to come (what's being said now is finished) */
export function hushDrivers(): void {
  if (reply !== null) clearTimeout(reply);
  reply = null;
}

/** CHARACTER SELECT opens */
export function announceDrivers(): void {
  hushDrivers();
  playVocalCallout(['select_driver'], 'force');
}

/** Moving to a driver: they introduce themselves, or the announcer does and they answer */
export function introduceDriver(id: DriverId): void {
  hushDrivers();
  const turn = picks.get(id) ?? 0;
  picks.set(id, turn + 1);
  if (turn % 2 === 0) {
    playVocalCallout([`${id}_pick_1`], 'force');
    return;
  }
  playVocalCallout([`name_${id}`], 'force');
  reply = setTimeout(() => {
    reply = null;
    playVocalCallout([`${id}_pick_2`], 'force');
  }, REPLY_MS);
}

/** Chosen */
export function driverChosen(id: DriverId): void {
  hushDrivers();
  playVocalCallout([`${id}_go_1`, `${id}_go_2`], 'force');
}

/** Setting off, as they come up on the LIVE monitor */
export function driverSetsOff(id: DriverId): void {
  playVocalCallout([`${id}_start_1`, `${id}_start_2`], 'priority');
}

/** On the results: pleased with how it went, or gutted */
export function driverReacts(id: DriverId, pleased: boolean): void {
  playVocalCallout([pleased ? `${id}_win` : `${id}_lose`], 'force');
}
