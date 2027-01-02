import { FIXED_DT } from './constants';

/** Screens that refresh at 60 or 120 Hz show a new frame every whole number of these */
const TICK = FIXED_DT / 2;
/** How far off a whole number of ticks a frame can be and still count as one (seconds) */
const WOBBLE = 0.001;

/**
 * Steadies the time between frames. The driving moves on in fixed 1/60 s steps, and the
 * screen's frame times wobble by a fraction of a millisecond: now and then that gave one frame
 * no step and the next one two, seen as a small jump. Frames that took about a whole number of
 * ticks count as exactly that, and what's rounded off is paid back once it adds up to a tick.
 */
export class FramePacer {
  private owed = 0;

  /** `dt` (seconds), steadied */
  steady(dt: number): number {
    const ticks = Math.round(dt / TICK);
    if (ticks < 1 || Math.abs(dt - ticks * TICK) > WOBBLE) return dt;
    let even = ticks * TICK;
    this.owed += dt - even;
    if (Math.abs(this.owed) >= TICK) {
      const back = Math.sign(this.owed) * TICK;
      this.owed -= back;
      even += back;
    }
    return even;
  }
}
