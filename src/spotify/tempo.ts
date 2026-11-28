/**
 * Song tempo lookup by Spotify track ID, from ReccoBeats (https://reccobeats.com), a free
 * API that took over Spotify's discontinued audio-features data. It gives the BPM (how far
 * apart beats are) but not where the beats fall; the beat clock works that out.
 */

export interface SongTempo {
  bpm: number;
  /** 0..1, how intense the song is (used to scale the visuals) */
  energy: number;
}

const ENDPOINT = 'https://api.reccobeats.com/v1/audio-features';
const CACHE_KEY = 'tempo.cache.v1';
/** Usable tempo range; values outside it are treated as unknown */
const MIN_BPM = 50;
const MAX_BPM = 220;

type Cache = Record<string, SongTempo | null>;

function readCache(): Cache {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Cache;
  } catch {
    return {};
  }
}

function writeCache(cache: Cache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Storage full or disabled: just don't cache
  }
}

/**
 * Tempo for a Spotify track, or null if ReccoBeats doesn't know the song.
 * Results (including "unknown") are cached in localStorage; network errors are not.
 */
export async function fetchTempo(spotifyTrackId: string): Promise<SongTempo | null> {
  const cache = readCache();
  if (spotifyTrackId in cache) return cache[spotifyTrackId];

  const response = await fetch(`${ENDPOINT}?ids=${encodeURIComponent(spotifyTrackId)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`ReccoBeats ${response.status}`);
  const json = (await response.json()) as { content?: Array<{ tempo?: number; energy?: number }> };
  const first = json.content?.[0];
  const bpm = first?.tempo;
  const result: SongTempo | null =
    typeof bpm === 'number' && bpm >= MIN_BPM && bpm <= MAX_BPM
      ? { bpm, energy: typeof first?.energy === 'number' ? first.energy : 0.6 }
      : null;

  cache[spotifyTrackId] = result;
  writeCache(cache);
  return result;
}

/** Most IDs per ReccoBeats request */
const BATCH = 20;

/**
 * Tempos for many tracks at once (for the music select screen). Unknown songs map to null.
 * Uses and fills the same cache as fetchTempo.
 */
export async function fetchTempos(spotifyTrackIds: string[]): Promise<Record<string, SongTempo | null>> {
  const cache = readCache();
  const out: Record<string, SongTempo | null> = {};
  const missing: string[] = [];
  for (const id of spotifyTrackIds) {
    if (id in cache) out[id] = cache[id];
    else missing.push(id);
  }
  for (let i = 0; i < missing.length; i += BATCH) {
    const ids = missing.slice(i, i + BATCH);
    const response = await fetch(`${ENDPOINT}?ids=${ids.map(encodeURIComponent).join(',')}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`ReccoBeats ${response.status}`);
    const json = (await response.json()) as {
      content?: Array<{ href?: string; tempo?: number; energy?: number }>;
    };
    // Results come back in any order; match them up by the Spotify link
    const byId = new Map<string, { tempo?: number; energy?: number }>();
    for (const item of json.content ?? []) {
      const id = item.href?.split('/track/')[1]?.split('?')[0];
      if (id) byId.set(id, item);
    }
    for (const id of ids) {
      const item = byId.get(id);
      const bpm = item?.tempo;
      const result: SongTempo | null =
        typeof bpm === 'number' && bpm >= MIN_BPM && bpm <= MAX_BPM
          ? { bpm, energy: typeof item?.energy === 'number' ? item.energy : 0.6 }
          : null;
      out[id] = result;
      cache[id] = result;
    }
  }
  writeCache(cache);
  return out;
}
