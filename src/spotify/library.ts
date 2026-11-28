import { SpotifyApiError, spotifyFetch, spotifyJson } from './api';

/** A song you can pick on the music select screen */
export interface LibraryTrack {
  id: string;
  uri: string;
  title: string;
  artist: string;
  coverUrl: string | null;
  durationMs: number;
}

/** Where a list of songs comes from */
export interface MusicSource {
  kind: 'top' | 'playlist';
  name: string;
  /** Playlist ID (playlists only) */
  id?: string;
  /** Spotify URI to play the whole list from (playlists only) */
  uri?: string;
}

interface ApiTrack {
  id: string | null;
  uri: string;
  name: string;
  type?: string;
  is_local?: boolean;
  duration_ms: number;
  artists?: Array<{ name: string }>;
  album?: { images?: Array<{ url: string; width: number | null }> };
}

/** Smallest cover that is still at least 64px (the game only needs 38x38) */
function pickCover(images: Array<{ url: string; width: number | null }> = []): string | null {
  const sorted = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sorted.find((i) => (i.width ?? 0) >= 64) ?? sorted[sorted.length - 1])?.url ?? null;
}

function toTrack(t: ApiTrack | null | undefined): LibraryTrack | null {
  // Skip local files, podcasts and anything without an ID
  if (!t || !t.id || t.is_local || (t.type && t.type !== 'track')) return null;
  return {
    id: t.id,
    uri: t.uri,
    title: t.name,
    artist: (t.artists ?? []).map((a) => a.name).join(', '),
    coverUrl: pickCover(t.album?.images),
    durationMs: t.duration_ms,
  };
}

const compact = <T>(items: Array<T | null>): T[] => items.filter((i): i is T => i !== null);

/** Your most played songs over the last month or so */
export async function fetchTopTracks(): Promise<LibraryTrack[]> {
  const page = await spotifyJson<{ items: ApiTrack[] }>('/me/top/tracks?limit=30&time_range=short_term');
  return compact(page.items.map(toTrack));
}

/**
 * Playlists you can read the songs of. Spotify only returns the songs of playlists you own
 * or collaborate on, so others are left out.
 */
export async function fetchPlaylists(): Promise<MusicSource[]> {
  const me = await spotifyJson<{ id: string }>('/me');
  const page = await spotifyJson<{
    items: Array<{ id: string; uri: string; name: string; collaborative: boolean; owner?: { id: string } } | null>;
  }>('/me/playlists?limit=50');
  return compact(
    page.items.map((p) =>
      p && (p.owner?.id === me.id || p.collaborative)
        ? { kind: 'playlist' as const, name: p.name, id: p.id, uri: p.uri }
        : null,
    ),
  );
}

export async function fetchPlaylistTracks(playlistId: string): Promise<LibraryTrack[]> {
  // The songs endpoint is /items now; each entry's song is in `item` (`track` on older responses)
  const page = await spotifyJson<{ items: Array<{ item?: ApiTrack | null; track?: ApiTrack | null }> }>(
    `/playlists/${encodeURIComponent(playlistId)}/items?limit=50`,
  );
  return compact(page.items.map((entry) => toTrack(entry.item ?? entry.track)));
}

/** Why playback couldn't start, in words for the screen */
export function playbackProblem(error: unknown): string {
  if (error instanceof SpotifyApiError) {
    if (error.reason === 'NO_ACTIVE_DEVICE' || error.status === 404) return 'OPEN SPOTIFY ON A DEVICE, THEN TRY AGAIN';
    if (error.reason === 'PREMIUM_REQUIRED' || error.status === 403) return 'PLAYBACK NEEDS SPOTIFY PREMIUM';
    if (error.status === 401) return 'PRESS N TO SIGN IN TO SPOTIFY AGAIN';
    if (error.status === 429) return 'SPOTIFY IS BUSY, TRY AGAIN IN A MOMENT';
  }
  return 'COULD NOT START THE SONG';
}

/**
 * Starts a song on your Spotify app. For a playlist it plays the playlist from that song,
 * so the music carries on afterwards; for top tracks it queues the rest of the list.
 * If no device is active, it picks the first one Spotify knows about.
 */
export async function playTrack(source: MusicSource, tracks: LibraryTrack[], index: number): Promise<void> {
  const body =
    source.kind === 'playlist' && source.uri
      ? { context_uri: source.uri, offset: { uri: tracks[index].uri }, position_ms: 0 }
      : { uris: tracks.slice(index).concat(tracks.slice(0, index)).map((t) => t.uri), position_ms: 0 };
  const play = (deviceId?: string): Promise<Response> =>
    spotifyFetch(`/me/player/play${deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : ''}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  try {
    await play();
  } catch (error) {
    const noDevice =
      error instanceof SpotifyApiError && (error.reason === 'NO_ACTIVE_DEVICE' || error.status === 404);
    if (!noDevice) throw error;
    // Nothing active: use an open but idle Spotify app if there is one
    const { devices } = await spotifyJson<{ devices: Array<{ id: string | null; is_restricted: boolean }> }>(
      '/me/player/devices',
    );
    const device = devices.find((d) => d.id && !d.is_restricted);
    if (!device?.id) throw error;
    await play(device.id);
  }
}
