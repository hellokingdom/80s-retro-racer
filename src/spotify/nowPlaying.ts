import { getAccessToken, handleRedirect, hasSession, isConfigured, login, logout } from './auth';
import type { LibraryTrack } from './library';
import { loadPixelCover } from './pixelArt';
import { spotifyFetch } from './api';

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
  /** A song we just asked Spotify to play, and until when to trust it over the API */
  /** We paused Spotify ourselves, so it's ours to start again */
  private held = false;
  private expectedId = '';
  private expectedUntil = 0;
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

  /** Signs in again, e.g. to grant new permissions (leaves the page) */
  async reconnect(): Promise<void> {
    if (isConfigured()) await login();
  }

  get signedIn(): boolean {
    return isConfigured() && hasSession();
  }

  /**
   * We just started this song from the music select screen: show it straight away, from
   * the beginning, and ignore Spotify still reporting the old song for a few seconds.
   */
  expect(track: LibraryTrack): void {
    this.expectedId = track.id;
    this.expectedUntil = performance.now() + 6000;
    if (this.track?.id !== track.id) {
      this.changedAt = performance.now();
      this.cover = null;
      this.coverFor = '';
    }
    this.track = { ...track, album: '' };
    this.progressMs = 0;
    this.progressAt = performance.now();
    this.status = 'playing';
    this.loadCover(track.coverUrl);
    this.schedule(1500);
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

  /** Game paused or carrying on: Spotify does the same, if it was playing. (If it can't, e.g. without Premium, the song just plays on.) */
  async hold(hold: boolean): Promise<void> {
    if (hold ? this.status !== 'playing' : !this.held) return;
    this.held = hold;
    try {
      await spotifyFetch(`/me/player/${hold ? 'pause' : 'play'}`, { method: 'PUT' });
      // Freeze (or restart) our idea of the position now, and check it against Spotify's shortly
      this.progressMs = this.positionMs();
      this.progressAt = performance.now();
      this.status = hold ? 'paused' : 'playing';
      this.schedule(hold ? POLL_MS : 700);
    } catch {
      this.held = false;
    }
  }

  private loadCover(url: string | null): void {
    if (!url || this.coverFor === url) return;
    this.coverFor = url;
    loadPixelCover(url)
      .then((c) => {
        if (this.track?.coverUrl === url) this.cover = c;
      })
      .catch(() => {
        this.coverFor = '';
      });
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
    // Just after we start a song, Spotify can briefly report nothing (or the old song)
    const waitingForExpected = this.expectedId !== '' && performance.now() < this.expectedUntil;
    if (response.status === 204) {
      if (waitingForExpected) return 1000;
      this.status = 'nothing-playing';
      return POLL_MS;
    }
    if (!response.ok) {
      this.status = 'error';
      return POLL_MS * 2;
    }

    const data = (await response.json()) as CurrentlyPlayingResponse;
    if (!data.item || data.currently_playing_type !== 'track') {
      if (waitingForExpected) return 1000;
      this.status = 'nothing-playing';
      return POLL_MS;
    }

    const item = data.item;
    if (waitingForExpected && item.id !== this.expectedId) return 1000;
    this.expectedId = '';
    // Smallest cover that is still at least 64px: we only need 38x38
    const images = [...(item.album?.images ?? [])].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
    const image = images.find((i) => (i.width ?? 0) >= 64) ?? images[images.length - 1];

    if (this.track?.id !== item.id) {
      this.changedAt = performance.now();
      this.cover = null;
      this.coverFor = '';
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

    this.loadCover(this.track.coverUrl);

    // Check again just after this song should end, so the next one shows up promptly
    const remaining = this.track.durationMs - this.progressMs;
    return data.is_playing ? Math.max(1000, Math.min(POLL_MS, remaining + 500)) : POLL_MS;
  }
}
