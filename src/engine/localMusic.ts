import type { SongShape } from './courseGen';
import pacificMileUrl from '../assets/music/pacific_mile.mp3';
import { COVER_PIXELS } from '../spotify/pixelArt';

/**
 * Built-in local race soundtrack ("Pacific Mile", 125 BPM) played whenever the user skips
 * Spotify music. Provides beat-clock sync, progress, and a 38x38 pixel-art sunset cover so
 * the music overlay and road beat stripes work identically to Spotify tracks.
 */

function createPacificMileCover(): HTMLCanvasElement {
  const s = COVER_PIXELS;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  if (!g) return c;

  // 80s synthwave twilight-to-sunset sky bands
  const sky = ['#160936', '#280f54', '#4d146d', '#861b7a', '#c92a76', '#f2576b', '#ff8e53', '#ffd26b'];
  const horizon = 23;
  for (let y = 0; y < horizon; y++) {
    const idx = Math.min(sky.length - 1, Math.floor((y / horizon) * sky.length));
    g.fillStyle = sky[idx];
    g.fillRect(0, y, s, 1);
  }

  // Retro sliced sun setting over the Pacific
  const cx = Math.floor(s / 2);
  const cy = 17;
  const r = 8;
  for (let y = cy - r; y <= Math.min(horizon - 1, cy + r); y++) {
    // Classic OutRun horizontal cutouts across lower half of sun
    if (y === 19 || y === 21) continue;
    const dy = y - cy;
    const dx = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    g.fillStyle = y < 14 ? '#fff3a8' : y < 18 ? '#ffbe4f' : '#ff5a78';
    g.fillRect(cx - dx, y, dx * 2 + 1, 1);
  }

  // Deep neon ocean with shimmering sun reflection
  for (let y = horizon; y < s; y++) {
    const t = (y - horizon) / (s - horizon);
    g.fillStyle = y % 2 === 0 ? '#12153d' : '#1b2059';
    g.fillRect(0, y, s, 1);
    const span = Math.max(1, Math.round((1 - t * 0.55) * 9));
    g.fillStyle = y % 2 === 0 ? '#ff6f7d' : '#ffd26b';
    g.fillRect(cx - Math.floor(span / 2) + ((y % 3) - 1), y, span, 1);
  }

  // Left & right coastal palm silhouettes
  g.fillStyle = '#090518';
  // Left trunk
  g.fillRect(4, 15, 2, 16);
  g.fillRect(5, 11, 2, 5);
  // Left fronds
  g.fillRect(1, 10, 10, 2);
  g.fillRect(2, 8, 8, 2);
  g.fillRect(0, 12, 4, 2);
  g.fillRect(8, 12, 4, 2);
  // Right trunk
  g.fillRect(32, 16, 2, 16);
  g.fillRect(31, 12, 2, 5);
  // Right fronds
  g.fillRect(27, 11, 10, 2);
  g.fillRect(28, 9, 8, 2);
  g.fillRect(26, 13, 4, 2);

  // Perspective neon cyan highway stripes on the bottom edge
  g.fillStyle = '#2cf6ff';
  g.fillRect(0, horizon, s, 1);
  return c;
}

export class LocalTrackPlayer {
  readonly id = 'local:pacific-mile';
  readonly title = 'Pacific Mile';
  readonly artist = 'Beat Racer OST';
  readonly bpm = 125;
  /** Beat phase offset measured against Pacific Mile's 125 BPM kick drum (seconds) */
  readonly beatOffsetSec = 0.1632;
  readonly cover: HTMLCanvasElement;

  active = false;
  changedAt = 0;

  private readonly el: HTMLAudioElement;
  private durationSec = 178.7036;
  private pendingPlay = false;
  private muted = false;
  private held = false;

  constructor() {
    this.cover = createPacificMileCover();
    this.el = new Audio(pacificMileUrl);
    this.el.loop = true;
    this.el.preload = 'auto';
    this.el.volume = 0.72;
    this.el.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(this.el.duration) && this.el.duration > 0) {
        this.durationSec = this.el.duration;
      }
    });

    // Retry playback on the next user gesture if autoplay was blocked
    const retry = (): void => {
      if (!this.pendingPlay || !this.active || this.muted || this.held || document.hidden) return;
      void this.el
        .play()
        .then(() => {
          this.pendingPlay = false;
        })
        .catch(() => {});
    };
    window.addEventListener('pointerdown', retry, { passive: true });
    window.addEventListener('keydown', retry, { passive: true });

    // Pause cleanly when the browser tab loses visibility and resume when returning
    document.addEventListener('visibilitychange', () => {
      if (!this.active) return;
      if (document.hidden || this.muted || this.held) {
        this.el.pause();
      } else {
        void this.el.play().catch(() => {
          this.pendingPlay = true;
        });
      }
    });
  }

  /**
   * Pacific Mile as a song, for its course (see generateCourse): a fixed ID so the course
   * is the same every time, its tempo, and a bright, upbeat, danceable feel.
   */
  get songShape(): SongShape {
    return {
      id: this.id,
      durationMs: Math.round(this.durationSec * 1000),
      bpm: this.bpm,
      energy: 0.75,
      danceability: 0.7,
      valence: 0.65,
    };
  }

  /** Mutes/pauses local music immediately when sound is disabled, and resumes when re-enabled. */
  setMuted(muted: boolean): void {
    this.muted = muted;
    this.el.muted = muted;
    if (muted) {
      this.pendingPlay = false;
      this.el.pause();
    } else if (this.active && !this.held && !document.hidden) {
      void this.el.play().catch(() => {
        this.pendingPlay = true;
      });
    }
  }

  /** Game paused: the song stops where it is, and carries on from there afterwards */
  hold(held: boolean): void {
    this.held = held;
    if (!this.active || this.muted) return;
    if (held) this.el.pause();
    else if (!document.hidden) {
      void this.el.play().catch(() => {
        this.pendingPlay = true;
      });
    }
  }

  /** Starts (or restarts) Pacific Mile from the beginning. */
  start(): void {
    this.held = false;
    this.active = true;
    this.changedAt = performance.now();
    try {
      this.el.currentTime = 0;
    } catch {
      // Metadata not yet loaded; playback will start at 0
    }
    this.pendingPlay = false;
    if (this.muted) {
      this.el.pause();
      return;
    }
    void this.el.play().catch(() => {
      this.pendingPlay = true;
    });
  }

  /** Stops playback and hands music control back to Spotify / menus. */
  stop(): void {
    this.active = false;
    this.pendingPlay = false;
    this.el.pause();
    try {
      this.el.currentTime = 0;
    } catch {
      // ignore
    }
  }

  get isPlaying(): boolean {
    return this.active && !this.el.paused && !this.el.ended;
  }

  /** 0..1 progress through the track */
  get progress(): number {
    if (this.durationSec <= 0) return 0;
    return Math.max(0, Math.min(1, (this.el.currentTime % this.durationSec) / this.durationSec));
  }

  /** Wall-clock timestamp (seconds) corresponding to beat 0 of the track, for BeatClock sync */
  songStartSec(nowSec: number): number | null {
    if (!this.isPlaying) return null;
    return nowSec - (this.el.currentTime - this.beatOffsetSec);
  }
}
