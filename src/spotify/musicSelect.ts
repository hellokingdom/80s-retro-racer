import type { LocalSong } from '../engine/localMusic';
import type { SelectView } from '../types';
import { hasAllScopes } from './auth';
import {
  fetchPlaylistTracks,
  fetchPlaylists,
  fetchTopTracks,
  playTrack,
  needsSignIn,
  playbackProblem,
} from './library';
import type { LibraryTrack, MusicSource } from './library';
import { loadPixelCover } from './pixelArt';
import { fetchTempos } from './tempo';

const OST: MusicSource = { kind: 'ost', name: 'BEAT RACER OST' };
const TOP: MusicSource = { kind: 'top', name: 'YOUR TOP TRACKS' };
/** Covers drawn either side of the selected song */
const VISIBLE_EACH_SIDE = 2;

/**
 * The songs on MUSIC SELECT, before every race: the game's own and, with Spotify, your top
 * tracks and playlists (started on your Spotify app), each with its pixel cover and BPM.
 */
export class MusicSelect {
  private sources: MusicSource[] = [OST];
  private names = [OST.name];
  /** Your playlists, once Spotify has sent them */
  private playlists: MusicSource[] = [];
  private sourceIndex = 0;
  private readonly tracksBySource = new Map<string, LibraryTrack[]>();
  private readonly selectedBySource = new Map<string, number>();
  private readonly covers = new Map<string, HTMLCanvasElement | 'loading' | 'failed'>();
  private readonly bpm = new Map<string, number | null>();
  private loading = false;
  private message = '';
  /** The message is something signing in to Spotify again would put right */
  private signIn = false;
  private busy = false;
  private playlistsLoaded = false;

  constructor(songs: readonly LocalSong[], chosen: string) {
    const list = songs.map((s) => ({ id: s.id, uri: '', title: s.title, artist: s.artist, coverUrl: s.id, durationMs: Math.round(s.seconds * 1000) }));
    this.tracksBySource.set('ost', list);
    this.selectedBySource.set('ost', Math.max(0, list.findIndex((s) => s.id === chosen)));
    for (const s of songs) {
      this.covers.set(s.id, s.cover);
      this.bpm.set(s.id, s.bpm);
    }
  }

  /** Shows a message in place of the dial. With `signIn` it's a button too, and reads on from "tap to" */
  say(text: string, signIn = false): void {
    this.message = text;
    this.signIn = signIn;
  }

  private get source(): MusicSource {
    return this.sources[this.sourceIndex];
  }

  private get key(): string {
    return this.source.kind === 'playlist' ? `pl:${this.source.id}` : this.source.kind;
  }

  private get tracks(): LibraryTrack[] {
    return this.tracksBySource.get(this.key) ?? [];
  }

  private get selected(): number {
    return this.selectedBySource.get(this.key) ?? 0;
  }

  private setSources(sources: MusicSource[]): void {
    const was = this.source;
    this.sources = sources;
    this.names = sources.map((s) => s.name);
    this.sourceIndex = Math.max(0, sources.findIndex((s) => s.kind === was.kind && s.id === was.id));
  }

  /** Opens with the game's own songs and, `withSpotify`, your lists (loaded the first time) */
  open(withSpotify: boolean): void {
    const first = withSpotify && this.sources.length === 1;
    this.setSources(withSpotify ? [OST, TOP, ...this.playlists] : [OST]);
    if (first) this.sourceIndex = 1;
    if (!withSpotify) {
      this.say('');
      return;
    }
    if (!hasAllScopes()) {
      this.say('GIVE THE GAME MUSIC PERMISSIONS', true);
      return;
    }
    this.say('');
    void this.loadCurrent();
    if (!this.playlistsLoaded) {
      this.playlistsLoaded = true;
      fetchPlaylists()
        .then((playlists) => {
          this.playlists = playlists;
          if (this.sources.length > 1) this.setSources([OST, TOP, ...playlists]);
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
    this.say('');
    this.loadVisibleCovers();
  }

  switchSource(step: number): void {
    const n = this.sources.length;
    this.sourceIndex = (((this.sourceIndex + step) % n) + n) % n;
    this.say('');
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
    this.say('STARTING SONG…');
    try {
      await playTrack(src, list, idx);
      this.say('');
      return true;
    } catch (error) {
      this.say(playbackProblem(error), needsSignIn(error));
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
      if (!tracks.length && this.key === key) this.say('NO SONGS HERE, TRY ANOTHER LIST');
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
      if (this.key === key) this.say('COULD NOT LOAD SONGS FROM SPOTIFY');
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
      signIn: this.signIn,
    };
  }
}
