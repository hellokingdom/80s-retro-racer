import type { FrameReport } from '../types';

/** A zone needs this much driving (ms) before it can be named the slowest */
const ZONE_MIN = 3000;

/** Frame times over one race, for the line under the results: how smoothly this device ran it. */
export class FrameStats {
  private times: number[] = [];
  private zones = new Map<string, { frames: number; ms: number }>();

  reset(): void {
    if (this.times.length === 0) return;
    this.times = [];
    this.zones.clear();
  }

  /** One frame of racing: how long since the last one, and where */
  add(ms: number, zone: string): void {
    if (ms <= 0) return;
    this.times.push(ms);
    const z = this.zones.get(zone);
    if (z) {
      z.frames++;
      z.ms += ms;
    } else this.zones.set(zone, { frames: 1, ms });
  }

  /** `pixels` is the size the game was drawn at. Null if there was no racing. */
  report(pixels: string): FrameReport | null {
    const n = this.times.length;
    if (n === 0) return null;
    const total = this.times.reduce((a, b) => a + b, 0);
    const slowest = [...this.times].sort((a, b) => b - a).slice(0, Math.ceil(n / 100));
    let zone: FrameReport['zone'] = null;
    for (const [name, z] of this.zones) {
      const fps = (z.frames * 1000) / z.ms;
      if (z.ms >= ZONE_MIN && (!zone || fps < zone.fps)) zone = { name, fps };
    }
    return {
      average: (n * 1000) / total,
      low: (slowest.length * 1000) / slowest.reduce((a, b) => a + b, 0),
      zone,
      pixels,
    };
  }
}
