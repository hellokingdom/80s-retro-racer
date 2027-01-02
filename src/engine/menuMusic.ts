import menuThemeUrl from '../assets/music/beat_racer_menu.mp3';

/** A little quieter than the songs you race to */
const VOLUME = 0.5;
/** Seconds to come in and go out */
const FADE_IN = 0.8;
const FADE_OUT = 0.3;
/** How much of it is left while someone talks over it, and the seconds to get there and back */
const UNDER_VOICE = 0.4;
const DUCK = 0.15;
const UNDUCK = 0.5;
/** Away from the menus longer than this (a race, rather than a moment), it starts again from the top */
const RESTART_AFTER = 8;
/** How often to ask again if the browser won't play it yet (most want a tap first) */
const RETRY_MS = 1000;

/** The theme that plays round and round on the menus. The file is exactly 55 bars, so it comes back in on the beat */
export class MenuMusic {
  private el: HTMLAudioElement | null = null;
  private wanted = false;
  private level = 0;
  private duck = 1;
  private stoppedAt = 0;
  private askedAt = -Infinity;

  constructor() {
    // (Some browsers only allow it from inside the tap itself)
    const now = (): void => this.play();
    for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, now, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.el?.pause();
      else this.play();
    });
  }

  private play(): void {
    if (!this.wanted || !this.el?.paused || document.hidden) return;
    this.askedAt = performance.now();
    this.el.play().catch(() => {});
  }

  /** Once a frame: whether it should be playing, how long since the last frame, and whether someone's talking over it */
  update(wanted: boolean, dt: number, talking: boolean): void {
    const now = performance.now();
    if (wanted && !this.wanted) {
      if (!this.el) {
        this.el = new Audio(menuThemeUrl);
        this.el.loop = true;
      } else if (this.el.paused && now - this.stoppedAt > RESTART_AFTER * 1000) this.el.currentTime = 0;
      this.wanted = true;
      this.play();
    } else if (!wanted && this.wanted) this.stoppedAt = now;
    this.wanted = wanted;
    const el = this.el;
    if (!el) return;
    if (wanted && el.paused && now - this.askedAt > RETRY_MS) this.play();
    if (el.paused) return;
    this.level = wanted ? Math.min(1, this.level + dt / FADE_IN) : Math.max(0, this.level - dt / FADE_OUT);
    this.duck = talking ? Math.max(UNDER_VOICE, this.duck - dt / DUCK) : Math.min(1, this.duck + dt / UNDUCK);
    const volume = Math.min(1, Math.max(0, VOLUME * this.level * this.duck));
    if (el.volume !== volume) el.volume = volume;
    if (this.level === 0) el.pause();
  }
}
