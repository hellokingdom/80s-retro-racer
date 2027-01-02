import type { SongShape } from './courseGen';
import canyonSunsetRunUrl from '../assets/music/canyon_sunset_run.mp3';
import chasingTheRoadUrl from '../assets/music/chasing_the_road.mp3';
import pacificMileUrl from '../assets/music/pacific_mile.mp3';
import propulsivePulseUrl from '../assets/music/propulsive_pulse.mp3';
import turboSprintUrl from '../assets/music/turbo_sprint.mp3';
import { COVER_PIXELS } from '../spotify/pixelArt';

/**
 * The game's own soundtrack, for racing without Spotify. Each song's tempo and where its beats
 * fall are measured, so the beat lines and boosts work as they do for a Spotify song.
 */

/** One of the game's own songs */
export interface LocalSong {
  /** (Also picks its road: the same one every time) */
  id: string;
  title: string;
  artist: string;
  url: string;
  cover: HTMLCanvasElement;
  bpm: number;
  seconds: number;
  /**
   * Where its first beat is, in seconds, at its steady `bpm`. For a song whose tempo drifts,
   * what that would be as heard at each moment: [seconds into the song, first beat].
   */
  firstBeat: number | ReadonlyArray<readonly [number, number]>;
  feel: Pick<SongShape, 'energy' | 'danceability' | 'valence'>;
}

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

/** A yellow car flat out down a night road, lights streaking past */
function createTurboSprintCover(): HTMLCanvasElement {
  const s = COVER_PIXELS;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  if (!g) return c;
  const box = (colour: string, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = colour;
    g.fillRect(x, y, w, h);
  };
  const horizon = 15;
  const sky = ['#0d0424', '#1a0b3d', '#3b0e57', '#6a1b7a', '#b8256a'];
  for (let y = 0; y < horizon; y++) box(sky[Math.floor((y / horizon) * sky.length)], 0, y, s, 1);
  // Peaks either side of where the road runs out
  for (const [mid, tall] of [[3, 6], [10, 4], [28, 4], [34, 7]]) {
    for (let i = 0; i < tall; i++) box('#14424c', mid - i, horizon - tall + i, i * 2 + 1, 1);
  }
  for (let y = horizon; y < s; y++) {
    const near = (y - horizon) / (s - horizon);
    box(y % 2 ? '#0d0424' : '#1a0b3d', 0, y, s, 1);
    const half = Math.round(1 + near * 17);
    box('#2b1f4d', 19 - half, y, half * 2, 1);
    box('#ff2a85', 19 - half - 1, y, 1 + Math.round(near), 1);
    box('#2cf6ff', 19 + half, y, 1 + Math.round(near), 1);
  }
  box('#ffb86b', 15, horizon - 1, 8, 1);
  box('#fff6d5', 17, horizon, 4, 1);
  // Streaks of light rushing out from the middle
  for (const [dx, dy, from, to, colour] of [[-1, -0.55, 6, 13, '#2cf6ff'], [1, -0.55, 8, 17, '#ff2a85'], [-1, -0.2, 9, 18, '#ff2a85'], [1, -0.2, 6, 14, '#2cf6ff'], [-1, 0.3, 11, 18, '#ffe96b'], [1, 0.3, 11, 18, '#ffe96b']] as const) {
    for (let i = from; i <= to; i++) box(colour, Math.round(19 + dx * i), Math.round(horizon + dy * i), 1, 1);
  }
  // The car, its exhausts alight
  box('#0d0424', 11, 32, 16, 3);
  box('#1f5f8b', 14, 21, 10, 4);
  box('#2cf6ff', 15, 22, 8, 1);
  box('#ffe96b', 13, 24, 12, 2);
  box('#ffe96b', 11, 26, 16, 5);
  box('#ffb86b', 11, 29, 16, 2);
  box('#0d0424', 12, 27, 14, 2);
  box('#ff2a85', 12, 27, 4, 2);
  box('#ff2a85', 22, 27, 4, 2);
  box('#fff6d5', 17, 29, 4, 1);
  box('#0d0424', 11, 31, 16, 1);
  box('#ffffff', 14, 32, 2, 1);
  box('#ffffff', 22, 32, 2, 1);
  for (let i = 0; i < 4; i++) {
    box(i < 2 ? '#2cf6ff' : '#ff2a85', 14 - (i > 1 ? 1 : 0), 33 + i, 2, 1);
    box(i < 2 ? '#2cf6ff' : '#ff2a85', 22 + (i > 1 ? 1 : 0), 33 + i, 2, 1);
  }
  return c;
}

/** A red car's tail lights, far off down a desert road into the sunset */
function createChasingTheRoadCover(): HTMLCanvasElement {
  const s = COVER_PIXELS;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  if (!g) return c;
  const box = (colour: string, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = colour;
    g.fillRect(x, y, w, h);
  };
  const horizon = 20;
  const sky = ['#10204f', '#1f3f78', '#2f7f96', '#6fc0a0', '#f5d37a', '#ffa04f', '#ff6a4a'];
  for (let y = 0; y < horizon; y++) box(sky[Math.floor((y / horizon) * sky.length)], 0, y, s, 1);
  for (const [x, y] of [[4, 2], [13, 4], [22, 1], [31, 3], [35, 7], [8, 7]]) box('#dff6ff', x, y, 1, 1);
  // Half a sun, sitting on the road's end
  for (let y = 11; y < horizon; y++) {
    const half = Math.round(Math.sqrt(81 - (y - horizon) ** 2));
    box(y < 15 ? '#fff3b0' : '#ffd25e', 19 - half, y, half * 2, 1);
  }
  // Flat-topped rocks
  for (const [x, y, w] of [[0, 13, 7], [7, 16, 3], [29, 15, 4], [33, 12, 5]]) {
    box('#7a2f4f', x, y, w, horizon - y);
    box('#c2504f', x, y, w, 1);
  }
  for (let y = horizon; y < s; y++) {
    const near = (y - horizon) / (s - horizon);
    box(y % 3 ? '#a8443f' : '#8c3545', 0, y, s, 1);
    const half = Math.round(1 + near * 15);
    box('#2a2140', 19 - half, y, half * 2, 1);
    box('#ffe9c0', 19 - half, y, 1, 1);
    box('#ffe9c0', 18 + half, y, 1, 1);
  }
  for (const [y, h, w] of [[30, 2, 1], [34, 4, 2]]) box('#ffd25e', 19 - Math.ceil(w / 2), y, w, h);
  // The car, and its lights on the road
  box('#1a1030', 14, 27, 10, 2);
  box('#3a1838', 16, 21, 6, 2);
  box('#8fe3ff', 17, 21, 4, 1);
  box('#e8303a', 15, 23, 8, 1);
  box('#e8303a', 14, 24, 10, 3);
  box('#a01c34', 14, 26, 10, 1);
  box('#ffd0a0', 14, 24, 3, 1);
  box('#ffd0a0', 21, 24, 3, 1);
  for (let y = 29; y < 34; y += 2) {
    box('#ff5a5a', 15, y, 1, 1);
    box('#ff5a5a', 22, y, 1, 1);
  }
  return c;
}

/** A winding road between tall canyon walls, a huge low sun at the end of it */
function createCanyonSunsetRunCover(): HTMLCanvasElement {
  const s = COVER_PIXELS;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  if (!g) return c;
  const box = (colour: string, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = colour;
    g.fillRect(x, y, w, h);
  };
  const horizon = 23;
  const sky = ['#ff4f7b', '#ff6f6a', '#ff935c', '#ffb65a', '#ffd873'];
  for (let y = 0; y < horizon; y++) box(sky[Math.floor((y / horizon) * sky.length)], 0, y, s, 1);
  for (let y = 7; y < horizon; y++) {
    const half = Math.round(Math.sqrt(Math.max(0, 72 - (y - 15) ** 2)));
    box(y < 13 ? '#fffbe0' : '#fff0a8', 19 - half, y, half * 2, 1);
  }
  for (const [x, y] of [[13, 5], [16, 4], [24, 6]]) {
    box('#5a1f5e', x, y, 1, 1);
    box('#5a1f5e', x + 1, y + 1, 1, 1);
    box('#5a1f5e', x + 2, y, 1, 1);
  }
  box('#8a3a6e', 0, horizon, s, s - horizon);
  // The walls step back into the distance, lit along the edge facing the sun
  for (const [wide, top, rock, band, edge] of [[14, 12, '#b04a78', '#9a3f70', '#ff9a78'], [10, 6, '#7d3072', '#6b2868', '#f0688a'], [6, 0, '#4a1d5c', '#3c174f', '#b84a86']] as const) {
    for (let y = top; y < s; y++) {
      const w = wide - (y - top < 3 ? 2 : 0) + (y > horizon ? Math.floor((y - horizon) / 5) : 0) - (y % 7 === 3 ? 1 : 0);
      const fill = y % 5 === 0 ? band : rock;
      if (y > horizon + 2 + (14 - wide)) continue;
      box(fill, 0, y, w, 1);
      box(fill, s - w, y, w, 1);
      box(edge, w - 1, y, 1, 1);
      box(edge, s - w, y, 1, 1);
    }
  }
  // The road swings left, then right, then away into the sun
  for (let y = horizon; y < s; y++) {
    const near = (y - horizon) / (s - horizon);
    const mid = Math.round(19 + Math.sin(near * 5.2) * 5 * (1 - near * 0.5));
    const half = Math.round(1 + near * 10);
    box('#2b1747', mid - half, y, half * 2, 1);
    box('#ffe9b0', mid - half, y, 1, 1);
    box('#ffe9b0', mid + half - 1, y, 1, 1);
    if (y % 4 < 2 && near > 0.15) box('#ffd25e', mid - (near > 0.6 ? 1 : 0), y, near > 0.6 ? 2 : 1, 1);
  }
  return c;
}

/** A car blasting out of a tunnel of neon rings, a heartbeat flashing across behind it */
function createPropulsivePulseCover(): HTMLCanvasElement {
  const s = COVER_PIXELS;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  if (!g) return c;
  const box = (colour: string, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = colour;
    g.fillRect(x, y, w, h);
  };
  // Rings spreading from the light at the far end, further apart as they come
  const rings = ['#f4fffb', '#b8fff0', '#0a1f4a', '#39f0d0', '#0b1a44', '#1fa8d8', '#0a143c', '#0a143c', '#3a63e0', '#091036', '#091036', '#7a3fe0', '#080c2e', '#080c2e', '#080c2e', '#b02fc8'];
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const far = Math.hypot(x + 0.5 - s / 2, (y + 0.5 - 15) * 1.1);
      box(rings[Math.min(rings.length - 1, Math.floor(far / 1.75))], x, y, 1, 1);
    }
  }
  // The road through it
  for (let y = 18; y < s; y++) {
    const near = (y - 18) / (s - 18);
    const half = Math.round(1 + near * 15);
    box(y % 2 ? '#140f38' : '#1a1446', 19 - half, y, half * 2, 1);
    box('#39f0d0', 19 - half, y, 1 + Math.round(near), 1);
    box('#39f0d0', 19 + half - 1 - Math.round(near), y, 1 + Math.round(near), 1);
  }
  // The heartbeat: one either side of the light
  for (const [colour, dy] of [['#a01258', 1], ['#ff5fa0', 0]] as const) {
    box(colour, 0, 15 + dy, s, 1);
    for (const left of [3, 25]) {
      box(rings[6], left + 3, 15 + dy, 4, 1);
      box(colour, left + 1, 14 + dy, 1, 1);
      box(colour, left + 3, 15 + dy, 1, 3);
      box(colour, left + 4, 8 + dy, 1, 8);
      box(colour, left + 5, 3 + dy, 1, 6);
      box(colour, left + 6, 8 + dy, 1, 14);
      box(colour, left + 7, 15 + dy, 1, 4);
    }
  }
  // The car, flames behind it
  box('#05081f', 10, 33, 18, 2);
  box('#0c2f4a', 14, 20, 10, 5);
  box('#8ff5ff', 15, 21, 8, 1);
  box('#f2f6ff', 13, 24, 12, 2);
  box('#f2f6ff', 11, 26, 16, 5);
  box('#a9b6e8', 11, 29, 16, 2);
  box('#05081f', 12, 27, 14, 2);
  box('#ff2a6a', 12, 27, 5, 1);
  box('#ff2a6a', 21, 27, 5, 1);
  box('#05081f', 11, 31, 3, 3);
  box('#05081f', 24, 31, 3, 3);
  box('#05081f', 14, 31, 10, 1);
  for (const x of [15, 20]) {
    box('#ffffff', x, 31, 3, 1);
    box('#fff08a', x, 32, 3, 2);
    box('#ffa02e', x, 34, 3, 1);
    box('#ff4f3a', x + 1, 35, 1, 2);
  }
  return c;
}

export const LOCAL_SONGS: readonly LocalSong[] = [
  {
    id: 'local:pacific-mile',
    title: 'Pacific Mile',
    artist: 'Beat Racer OST',
    url: pacificMileUrl,
    cover: createPacificMileCover(),
    bpm: 125,
    seconds: 178.7036,
    firstBeat: 0.1632,
    feel: { energy: 0.75, danceability: 0.7, valence: 0.65 },
  },
  {
    id: 'local:turbo-sprint',
    title: 'Turbo Sprint',
    artist: 'Beat Racer OST',
    url: turboSprintUrl,
    cover: createTurboSprintCover(),
    bpm: 144,
    seconds: 147.2,
    // Steady for 50 seconds, then it gradually speeds up, to nearly 146 at the end
    firstBeat: [
      [0, 0.222], [50, 0.22], [57, 0.212], [64, 0.205], [71, 0.198], [78, 0.192], [85, 0.18], [92, 0.166], [99, 0.147],
      [106, 0.123], [113, 0.088], [120, 0.051], [127, 0.002], [134, -0.06], [141, -0.139], [147.2, -0.222],
    ],
    feel: { energy: 0.95, danceability: 0.6, valence: 0.6 },
  },
  {
    id: 'local:chasing-the-road',
    title: 'Chasing the Road',
    artist: 'Beat Racer OST',
    url: chasingTheRoadUrl,
    cover: createChasingTheRoadCover(),
    bpm: 173.5,
    seconds: 274.3735,
    // Starts nearer 172, settles for the middle, then edges up
    firstBeat: [
      [0, 0.081], [10, 0.171], [20, 0.251], [30, 0.311], [40, 0.339], [50, 0.364], [60, 0.387], [80, 0.402], [100, 0.416],
      [120, 0.426], [140, 0.415], [160, 0.407], [180, 0.383], [200, 0.365], [210, 0.344], [220, 0.322], [240, 0.304],
      [260, 0.273], [274, 0.183],
    ],
    feel: { energy: 0.85, danceability: 0.6, valence: 0.7 },
  },
  {
    id: 'local:canyon-sunset-run',
    title: 'Canyon Sunset Run',
    artist: 'Beat Racer OST',
    url: canyonSunsetRunUrl,
    cover: createCanyonSunsetRunCover(),
    bpm: 174,
    seconds: 156.7735,
    firstBeat: 0.11,
    feel: { energy: 0.9, danceability: 0.65, valence: 0.8 },
  },
  {
    id: 'local:propulsive-pulse',
    title: 'Propulsive Pulse',
    artist: 'Beat Racer OST',
    url: propulsivePulseUrl,
    cover: createPropulsivePulseCover(),
    bpm: 142.5,
    seconds: 207.3735,
    // Speeds up all the way through, from under 141 to over 144
    firstBeat: [
      [0, 0.103], [8, 0.199], [16, 0.286], [24, 0.37], [32, 0.45], [40, 0.524], [48, 0.594], [56, 0.659], [64, 0.721],
      [72, 0.778], [80, 0.832], [88, 0.879], [96, 0.917], [104, 0.947], [112, 0.972], [120, 0.986], [128, 0.982], [136, 0.965],
      [144, 0.934], [152, 0.891], [160, 0.83], [168, 0.757], [176, 0.676], [184, 0.586], [192, 0.487], [200, 0.382], [207.4, 0.282],
    ],
    feel: { energy: 0.85, danceability: 0.72, valence: 0.6 },
  },
];

/** Where a song's first beat would be, going by the beats around `at` seconds in */
function firstBeatAt({ firstBeat }: LocalSong, at: number): number {
  if (typeof firstBeat === 'number') return firstBeat;
  const next = firstBeat.findIndex(([time]) => time > at);
  if (next <= 0) return firstBeat[next === 0 ? 0 : firstBeat.length - 1][1];
  const [t0, b0] = firstBeat[next - 1];
  const [t1, b1] = firstBeat[next];
  return b0 + ((b1 - b0) * (at - t0)) / (t1 - t0);
}

const LAST_SONG = 'beatRacer.song';

export class LocalTrackPlayer {
  /** The song chosen (the last one raced to, when the game starts) */
  song = LOCAL_SONGS.find((s) => s.id === localStorage.getItem(LAST_SONG)) ?? LOCAL_SONGS[0];

  active = false;
  changedAt = 0;

  private readonly el: HTMLAudioElement;
  private pendingPlay = false;
  private muted = false;
  private held = false;

  constructor() {
    this.el = new Audio(this.song.url);
    this.el.loop = true;
    this.el.preload = 'auto';
    this.el.volume = 0.72;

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

  /** Changes song; `start` plays it */
  choose(id: string): void {
    const song = LOCAL_SONGS.find((s) => s.id === id);
    if (!song || song === this.song) return;
    this.stop();
    this.song = song;
    this.el.src = song.url;
    localStorage.setItem(LAST_SONG, id);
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

  /** Starts (or restarts) the song from the beginning. */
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
    const { seconds } = this.song;
    return Math.max(0, Math.min(1, (this.el.currentTime % seconds) / seconds));
  }

  /** Wall-clock timestamp (seconds) corresponding to beat 0 of the track, for BeatClock sync */
  songStartSec(nowSec: number): number | null {
    if (!this.isPlaying) return null;
    return nowSec - (this.el.currentTime - firstBeatAt(this.song, this.el.currentTime));
  }
}
