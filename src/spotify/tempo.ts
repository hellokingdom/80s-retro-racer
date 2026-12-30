/**
 * Song tempo lookup by Spotify track ID, from ReccoBeats (https://reccobeats.com), a free
 * API that took over Spotify's discontinued audio-features data. It gives the BPM (how far
 * apart beats are) but not where the beats fall; the beat clock works that out.
 */

export interface SongTempo {
  bpm: number;
  /** 0..1 audio features, used to shape the song's course */
  energy: number;
  danceability: number;
  /** Happy (1) vs dark (0) */
  valence: number;
}

interface RawFeatures {
  href?: string;
  tempo?: number;
  energy?: number;
  danceability?: number;
  valence?: number;
}

const feature = (v: unknown, fallback: number): number => (typeof v === 'number' ? v : fallback);

function toTempo(item: RawFeatures | undefined): SongTempo | null {
  const bpm = item?.tempo;
  if (typeof bpm !== 'number' || bpm < MIN_BPM || bpm > MAX_BPM) return null;
  return {
    bpm,
    energy: feature(item?.energy, 0.6),
    danceability: feature(item?.danceability, 0.6),
    valence: feature(item?.valence, 0.5),
  };
}

const ENDPOINT = 'https://api.reccobeats.com/v1/audio-features';
const CACHE_KEY = 'tempo.cache.v2';
/** Usable tempo range; values outside it are treated as unknown */
const MIN_BPM = 50;
const MAX_BPM = 220;
const TIMEOUT_MS = 2500;

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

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

  const response = await fetchWithTimeout(`${ENDPOINT}?ids=${encodeURIComponent(spotifyTrackId)}`);
  if (!response.ok) throw new Error(`ReccoBeats ${response.status}`);
  const json = (await response.json()) as { content?: RawFeatures[] };
  const result = toTempo(json.content?.[0]);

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
    const response = await fetchWithTimeout(`${ENDPOINT}?ids=${ids.map(encodeURIComponent).join(',')}`);
    if (!response.ok) throw new Error(`ReccoBeats ${response.status}`);
    const json = (await response.json()) as { content?: RawFeatures[] };
    // Results come back in any order; match them up by the Spotify link
    const byId = new Map<string, RawFeatures>();
    for (const item of json.content ?? []) {
      const id = item.href?.split('/track/')[1]?.split('?')[0];
      if (id) byId.set(id, item);
    }
    for (const id of ids) {
      const result = toTempo(byId.get(id));
      out[id] = result;
      cache[id] = result;
    }
  }
  writeCache(cache);
  return out;
}
