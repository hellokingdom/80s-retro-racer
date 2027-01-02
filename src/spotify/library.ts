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
  /** (`ost`: the game's own songs, nothing to do with Spotify) */
  kind: 'ost' | 'top' | 'playlist';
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
    uri: t.uri || `spotify:track:${t.id}`,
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
  type PlaylistItemsPage = { items: Array<{ item?: ApiTrack | null; track?: ApiTrack | null }> };
  const id = encodeURIComponent(playlistId);
  let page: PlaylistItemsPage;
  try {
    // Newer Spotify endpoint uses /items (entries expose `item` or `track`)
    page = await spotifyJson<PlaylistItemsPage>(`/playlists/${id}/items?limit=50`);
  } catch (error) {
    if (error instanceof SpotifyApiError && (error.status === 404 || error.status === 400)) {
      page = await spotifyJson<PlaylistItemsPage>(`/playlists/${id}/tracks?limit=50`);
    } else {
      throw error;
    }
  }
  return compact(page.items.map((entry) => toTrack(entry.item ?? entry.track)));
}

/** Signing in to Spotify again would put it right */
export const needsSignIn = (error: unknown): boolean =>
  error instanceof SpotifyApiError && (error.status === 401 || (error.status === 403 && /scope/i.test(error.message)));

/** Why playback couldn't start, in words for the screen (after "tap to", if `needsSignIn`) */
export function playbackProblem(error: unknown): string {
  if (error instanceof SpotifyApiError) {
    if (error.reason === 'NO_ACTIVE_DEVICE' || error.status === 404) {
      return 'OPEN SPOTIFY & TAP PLAY ONCE TO WAKE IT';
    }
    if (error.reason === 'PREMIUM_REQUIRED') return 'PLAYBACK NEEDS SPOTIFY PREMIUM';
    if (error.status === 403) {
      if (/scope/i.test(error.message)) return 'RECONNECT SPOTIFY PERMISSIONS';
      return 'SPOTIFY REFUSED PLAYBACK (NEEDS PREMIUM / ACTIVE APP)';
    }
    if (error.status === 401) return 'SIGN IN TO SPOTIFY AGAIN';
    if (error.status === 429) return 'SPOTIFY IS BUSY, TRY AGAIN IN A MOMENT';
  }
  return 'COULD NOT START THE SONG';
}

interface SpotifyDevice {
  id: string | null;
  is_active: boolean;
  is_restricted: boolean;
  name: string;
  type: string;
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));

/** Picks the best available Spotify Connect device: active first, then local computer/phone. */
function pickBestDevice(devices: SpotifyDevice[]): SpotifyDevice | null {
  const playable = devices.filter((d) => Boolean(d.id) && !d.is_restricted);
  if (!playable.length) return null;
  const active = playable.find((d) => d.is_active);
  if (active) return active;
  const preferMobile = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const primaryType = preferMobile ? 'smartphone' : 'computer';
  const secondaryType = preferMobile ? 'computer' : 'smartphone';
  return (
    playable.find((d) => d.type.toLowerCase() === primaryType) ??
    playable.find((d) => d.type.toLowerCase() === secondaryType) ??
    playable[0]
  );
}

async function fetchBestDevice(): Promise<SpotifyDevice | null> {
  try {
    const { devices } = await spotifyJson<{ devices: SpotifyDevice[] }>('/me/player/devices');
    return pickBestDevice(devices ?? []);
  } catch (error) {
    console.warn('[Spotify] Could not list devices:', error);
    return null;
  }
}

async function transferToDevice(deviceId: string, play = false): Promise<void> {
  await spotifyFetch('/me/player', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ device_ids: [deviceId], play }),
  });
}

async function isPlayingTrack(trackId: string): Promise<boolean | null> {
  try {
    const res = await spotifyFetch('/me/player/currently-playing');
    if (res.status === 204) return false;
    const data = (await res.json()) as { is_playing?: boolean; item?: { id?: string } | null };
    return Boolean(data.is_playing && (!trackId || data.item?.id === trackId));
  } catch {
    return null;
  }
}

/**
 * Starts a song on your Spotify app.
 * - Discovers available Spotify Connect devices (preferring the active app, then Computer/Phone)
 *   and transfers playback to wake an idle desktop/mobile client before issuing /play.
 * - Falls back from playlist context -> queued track URIs -> single track URI if Spotify rejects
 *   a relinked track offset or multi-URI list.
 * - Verifies playback actually started and retries once if an idle client silently dropped a 204.
 */
export async function playTrack(source: MusicSource, tracks: LibraryTrack[], index: number): Promise<void> {
  const selected = tracks[index];
  if (!selected) throw new Error('No track selected');

  const selectedUri = selected.uri || `spotify:track:${selected.id}`;
  const queueUris = tracks
    .slice(index)
    .concat(tracks.slice(0, index))
    .slice(0, 25)
    .map((t) => t.uri || `spotify:track:${t.id}`);

  const payloads: Array<Record<string, unknown>> = [];
  if (source.kind === 'playlist' && source.uri) {
    payloads.push({ context_uri: source.uri, offset: { uri: selectedUri }, position_ms: 0 });
  }
  if (queueUris.length > 1) {
    payloads.push({ uris: queueUris, position_ms: 0 });
  }
  payloads.push({ uris: [selectedUri], position_ms: 0 });

  let device = await fetchBestDevice();
  let wokeIdleDevice = false;

  // If the Spotify app is open but idle (not currently active), transfer playback to wake it
  if (device?.id && !device.is_active) {
    try {
      await transferToDevice(device.id, false);
      wokeIdleDevice = true;
      await delay(250);
    } catch (err) {
      console.warn('[Spotify] Transfer to idle device failed, continuing to play:', err);
    }
  }

  const sendPlay = (body: Record<string, unknown>, deviceId?: string): Promise<Response> =>
    spotifyFetch(`/me/player/play${deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : ''}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  let lastError: unknown = null;
  let succeeded = false;

  for (const body of payloads) {
    try {
      await sendPlay(body, device?.id ?? undefined);
      succeeded = true;
      break;
    } catch (error) {
      lastError = error;
      console.warn('[Spotify] /me/player/play attempt failed:', error);
      if (!(error instanceof SpotifyApiError)) throw error;
      if (error.reason === 'PREMIUM_REQUIRED' || error.status === 401 || error.status === 429) {
        throw error;
      }

      // If no active device yet, refresh devices and transfer to wake an open app
      if (error.reason === 'NO_ACTIVE_DEVICE' || error.status === 404) {
        const refreshed = await fetchBestDevice();
        if (refreshed?.id) {
          device = refreshed;
          const targetId = refreshed.id;
          try {
            await transferToDevice(targetId, false);
            wokeIdleDevice = true;
            await delay(350);
            await sendPlay(body, targetId);
            succeeded = true;
            break;
          } catch (retryErr) {
            lastError = retryErr;
            console.warn('[Spotify] Retry after device transfer failed:', retryErr);
            if (
              retryErr instanceof SpotifyApiError &&
              (retryErr.reason === 'PREMIUM_REQUIRED' || retryErr.status === 401 || retryErr.status === 429)
            ) {
              throw retryErr;
            }
          }
        }
      }
      // Otherwise try next simpler payload (e.g. playlist offset -> uris -> single track uri)
    }
  }

  if (!succeeded) {
    throw lastError ?? new SpotifyApiError(404, 'NO_ACTIVE_DEVICE', 'No active Spotify device found');
  }

  // Some desktop Spotify clients return 204 when waking from idle without actually starting audio.
  // Verify briefly and send one clean single-track retry if it stayed paused.
  await delay(wokeIdleDevice ? 450 : 300);
  const playing = await isPlayingTrack(selected.id);
  if (playing === false) {
    try {
      if (device?.id) {
        await transferToDevice(device.id, false).catch(() => {});
        await delay(200);
      }
      await sendPlay({ uris: [selectedUri], position_ms: 0 }, device?.id ?? undefined);
    } catch (err) {
      console.warn('[Spotify] Post-verify playback nudge failed:', err);
    }
  }
}
