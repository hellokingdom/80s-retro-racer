import { getAccessToken } from './auth';

const API = 'https://api.spotify.com/v1';

/** A Spotify API error with the reason Spotify gave (e.g. NO_ACTIVE_DEVICE, PREMIUM_REQUIRED) */
export class SpotifyApiError extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
    message: string,
  ) {
    super(message);
  }
}

/** Authorised request to the Spotify Web API; refreshes the token once on 401. */
export async function spotifyFetch(path: string, init: RequestInit = {}, retried = false): Promise<Response> {
  const token = await getAccessToken(retried);
  if (!token) throw new SpotifyApiError(401, 'SIGNED_OUT', 'Not signed in to Spotify');
  const response = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
  });
  if (response.status === 401 && !retried) return spotifyFetch(path, init, true);
  if (!response.ok && response.status !== 204) {
    let reason = '';
    let message = `Spotify ${response.status}`;
    try {
      const body = (await response.json()) as { error?: { reason?: string; message?: string } };
      reason = body.error?.reason ?? '';
      message = body.error?.message ?? message;
    } catch {
      // No JSON body
    }
    throw new SpotifyApiError(response.status, reason, message);
  }
  return response;
}

export async function spotifyJson<T>(path: string): Promise<T> {
  return (await spotifyFetch(path)).json() as Promise<T>;
}
