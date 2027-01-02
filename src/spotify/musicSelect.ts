import type { SelectView } from '../types';
import { hasAllScopes } from './auth';
import {
  fetchPlaylistTracks,
  fetchPlaylists,
  fetchTopTracks,
  playTrack,
  playbackProblem,
} from './library';
import type { LibraryTrack, MusicSource } from './library';
import { loadPixelCover } from './pixelArt';
import { fetchTempos } from './tempo';

const TOP: MusicSource = { kind: 'top', name: 'YOUR TOP TRACKS' };
/** Covers drawn either side of the selected song */
const VISIBLE_EACH_SIDE = 2;

/**
 * The SELECT MUSIC screen before a race: browse your top tracks or one of your playlists,
 * see each song's pixel cover and BPM, and start it on your Spotify app.
 */
export class MusicSelect {
  private sources: MusicSource[] = [TOP];
  private names = [TOP.name];
  private sourceIndex = 0;
  private readonly tracksBySource = new Map<string, LibraryTrack[]>();
  private readonly selectedBySource = new Map<string, number>();
  private readonly covers = new Map<string, HTMLCanvasElement | 'loading' | 'failed'>();
  private readonly bpm = new Map<string, number | null>();
  private loading = false;
  private message = '';
  private busy = false;
  private playlistsLoaded = false;

  private get source(): MusicSource {
    return this.sources[this.sourceIndex];
  }

  private get key(): string {
    return this.source.kind === 'top' ? 'top' : `pl:${this.source.id}`;
  }

  private get tracks(): LibraryTrack[] {
    return this.tracksBySource.get(this.key) ?? [];
  }

  private get selected(): number {
    return this.selectedBySource.get(this.key) ?? 0;
  }

  /** Loads the current list (and your playlists) the first time the screen opens. */
  open(): void {
    if (!hasAllScopes()) {
      this.message = 'PRESS N TO GIVE THE GAME MUSIC PERMISSIONS';
      return;
    }
    this.message = '';
    void this.loadCurrent();
    if (!this.playlistsLoaded) {
      this.playlistsLoaded = true;
      fetchPlaylists()
        .then((playlists) => {
          this.sources = [TOP, ...playlists];
          this.names = this.sources.map((s) => s.name);
        })
        .catch(() => {
          this.playlistsLoaded = false;
        });
    }
  }

  move(step: number): void {
    const n = this.tracks.length;
    if (!n) return;
    this.selectedBySource.set(this.key, (this.selected + step + n) % n);
    this.message = '';
    this.loadVisibleCovers();
  }

  switchSource(step: number): void {
    const n = this.sources.length;
    this.sourceIndex = (((this.sourceIndex + step) % n) + n) % n;
    this.message = '';
    void this.loadCurrent();
  }

  /** Starts the selected song (or a specific snapshot) on Spotify. Resolves true if started. */
  async confirm(snapshot?: { source: MusicSource; tracks: LibraryTrack[]; index: number }): Promise<boolean> {
    if (this.busy) return false;
    const src = snapshot?.source ?? this.source;
    const list = snapshot?.tracks ?? this.tracks;
    const idx = snapshot?.index ?? this.selected;
    const track = list[idx];
    if (!track) return false;
    this.busy = true;
    this.message = 'STARTING SONG…';
    try {
      await playTrack(src, list, idx);
      this.message = '';
      return true;
    } catch (error) {
      this.message = playbackProblem(error);
      return false;
    } finally {
      this.busy = false;
    }
  }

  /** Snapshot of the currently highlighted track and list so async course building never drifts */
  selectedSnapshot(): { source: MusicSource; tracks: LibraryTrack[]; index: number; track: LibraryTrack } | null {
    const track = this.tracks[this.selected];
    if (!track) return null;
    return { source: this.source, tracks: this.tracks, index: this.selected, track };
  }

  /** The song that was picked (for the beat clock to use straight away) */
  get selectedTrack(): LibraryTrack | null {
    return this.tracks[this.selected] ?? null;
  }

  bpmOf(id: string): number | null {
    return this.bpm.get(id) ?? null;
  }

  /** Returns the already-loaded pixel cover canvas for a URL, if ready */
  coverOf(url: string | null): HTMLCanvasElement | null {
    if (!url) return null;
    const c = this.covers.get(url);
    return c instanceof HTMLCanvasElement ? c : null;
  }

  private async loadCurrent(): Promise<void> {
    const key = this.key;
    const source = this.source;
    if (this.tracksBySource.has(key)) {
      this.loadVisibleCovers();
      return;
    }
    this.loading = true;
    try {
      const tracks = source.kind === 'top' ? await fetchTopTracks() : await fetchPlaylistTracks(source.id ?? '');
      this.tracksBySource.set(key, tracks);
      if (!tracks.length && this.key === key) this.message = 'NO SONGS HERE, TRY ANOTHER LIST';
      this.loadVisibleCovers();
      // BPMs for the whole list in one go
      const missing = tracks.map((t) => t.id).filter((id) => !this.bpm.has(id));
      if (missing.length) {
        fetchTempos(missing)
          .then((tempos) => {
            for (const id of missing) this.bpm.set(id, tempos[id]?.bpm ?? null);
          })
          .catch(() => {
            // BPM is a nice-to-have on this screen
          });
      }
    } catch {
      if (this.key === key) this.message = 'COULD NOT LOAD SONGS FROM SPOTIFY';
    } finally {
      this.loading = false;
    }
  }

  private loadVisibleCovers(): void {
    const n = this.tracks.length;
    for (let d = -VISIBLE_EACH_SIDE - 1; d <= VISIBLE_EACH_SIDE + 1; d++) {
      const track = this.tracks[(((this.selected + d) % n) + n) % n];
      const url = track?.coverUrl;
      if (!url || this.covers.has(url)) continue;
      this.covers.set(url, 'loading');
      loadPixelCover(url)
        .then((c) => this.covers.set(url, c))
        .catch(() => this.covers.set(url, 'failed'));
    }
  }

  /** Everything the renderer needs for this frame */
  view(): SelectView {
    const n = this.tracks.length;
    const cards: SelectView['cards'] = [];
    if (n) {
      // A short list shows each song once instead of wrapping round
      const before = Math.min(VISIBLE_EACH_SIDE, Math.floor((n - 1) / 2));
      const after = Math.min(VISIBLE_EACH_SIDE, n - 1 - before);
      for (let d = -before; d <= after; d++) {
        const track = this.tracks[(((this.selected + d) % n) + n) % n];
        const cover = track.coverUrl ? this.covers.get(track.coverUrl) : undefined;
        cards.push({
          offset: d,
          title: track.title,
          artist: track.artist,
          cover: cover instanceof HTMLCanvasElement ? cover : null,
          bpm: this.bpm.get(track.id) ?? null,
          durationMs: track.durationMs,
        });
      }
    }
    return {
      sourceNames: this.names,
      sourceIndex: this.sourceIndex,
      position: n ? this.selected + 1 : 0,
      total: n,
      cards,
      loading: this.loading,
      busy: this.busy,
      message: this.message,
    };
  }
}
