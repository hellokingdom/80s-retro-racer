import { getAccessToken, handleRedirect, hasSession, isConfigured, login, logout } from './auth';
import { loadPixelCover } from './pixelArt';

export type SpotifyStatus =
  | 'not-configured'
  | 'signed-out'
  | 'connecting'
  | 'playing'
  | 'paused'
  | 'nothing-playing'
  | 'error';

export interface NowPlayingTrack {
  /** Spotify track ID (used later to look up tempo) */
  id: string;
  title: string;
  artist: string;
  album: string;
  coverUrl: string | null;
  durationMs: number;
}

/** How often to ask Spotify what's playing */
const POLL_MS = 5000;
const CURRENTLY_PLAYING_URL = 'https://api.spotify.com/v1/me/player/currently-playing';

interface CurrentlyPlayingResponse {
  is_playing: boolean;
  progress_ms: number | null;
  currently_playing_type: string;
  item: {
    id: string;
    name: string;
    duration_ms: number;
    artists?: Array<{ name: string }>;
    album?: { name: string; images?: Array<{ url: string; width: number | null }> };
  } | null;
}

/**
 * Keeps track of the song playing on the user's Spotify account (on any device), and its
 * pixel-art cover. Song position is estimated between polls so it stays smooth.
 */
export class SpotifyNowPlaying {
  status: SpotifyStatus = isConfigured() ? (hasSession() ? 'connecting' : 'signed-out') : 'not-configured';
  track: NowPlayingTrack | null = null;
  cover: HTMLCanvasElement | null = null;
  /** performance.now() when the current track was first seen */
  changedAt = 0;

  private progressMs = 0;
  private progressAt = 0;
  private timer: number | undefined;
  private coverFor = '';

  /** Call once at start-up: finishes a sign-in redirect if there is one, then starts polling. */
  async start(): Promise<void> {
    if (!isConfigured()) return;
    await handleRedirect();
    if (hasSession()) {
      this.status = 'connecting';
      this.schedule(0);
    } else {
      this.status = 'signed-out';
    }
  }

  async connect(): Promise<void> {
    if (!isConfigured()) return;
    if (!hasSession()) await login(); // leaves the page; we come back via start()
  }

  disconnect(): void {
    window.clearTimeout(this.timer);
    logout();
    this.status = isConfigured() ? 'signed-out' : 'not-configured';
    this.track = null;
    this.cover = null;
  }

  /** Estimated position in the song, in ms */
  positionMs(now = performance.now()): number {
    if (!this.track) return 0;
    const running = this.status === 'playing' ? now - this.progressAt : 0;
    return Math.min(this.track.durationMs, this.progressMs + running);
  }

  private schedule(ms: number): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.poll(), ms);
  }

  private async poll(): Promise<void> {
    let next = POLL_MS;
    try {
      next = await this.fetchNowPlaying();
    } catch {
      this.status = 'error';
      next = POLL_MS * 2;
    }
    if (hasSession()) this.schedule(next);
    else this.status = 'signed-out';
  }

  /** One request; returns how long to wait before the next one. */
  private async fetchNowPlaying(retried = false): Promise<number> {
    const token = await getAccessToken(retried);
    if (!token) {
      this.status = 'signed-out';
      return POLL_MS;
    }
    const response = await fetch(CURRENTLY_PLAYING_URL, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401 && !retried) return this.fetchNowPlaying(true);
    if (response.status === 429) {
      // Rate limited: wait as long as Spotify asks
      const wait = Number(response.headers.get('Retry-After') ?? '10');
      return Math.max(POLL_MS, wait * 1000);
    }
    if (response.status === 204) {
      this.status = 'nothing-playing';
      return POLL_MS;
    }
    if (!response.ok) {
      this.status = 'error';
      return POLL_MS * 2;
    }

    const data = (await response.json()) as CurrentlyPlayingResponse;
    if (!data.item || data.currently_playing_type !== 'track') {
      this.status = 'nothing-playing';
      return POLL_MS;
    }

    const item = data.item;
    // Smallest cover that is still at least 64px: we only need 32x32
    const images = [...(item.album?.images ?? [])].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
    const image = images.find((i) => (i.width ?? 0) >= 64) ?? images[images.length - 1];

    if (this.track?.id !== item.id) {
      this.changedAt = performance.now();
      this.cover = null;
    }
    this.track = {
      id: item.id,
      title: item.name,
      artist: (item.artists ?? []).map((a) => a.name).join(', '),
      album: item.album?.name ?? '',
      coverUrl: image?.url ?? null,
      durationMs: item.duration_ms,
    };
    this.progressMs = data.progress_ms ?? 0;
    this.progressAt = performance.now();
    this.status = data.is_playing ? 'playing' : 'paused';

    if (this.track.coverUrl && this.coverFor !== this.track.coverUrl) {
      const url = this.track.coverUrl;
      this.coverFor = url;
      loadPixelCover(url)
        .then((c) => {
          if (this.track?.coverUrl === url) this.cover = c;
        })
        .catch(() => {
          this.coverFor = '';
        });
    }

    // Check again just after this song should end, so the next one shows up promptly
    const remaining = this.track.durationMs - this.progressMs;
    return data.is_playing ? Math.max(1000, Math.min(POLL_MS, remaining + 500)) : POLL_MS;
  }
}
