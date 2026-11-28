/**
 * Spotify sign-in using the Authorization Code flow with PKCE (no client secret, safe in
 * a browser). Tokens are kept in this browser's localStorage only.
 *
 * Setup: create an app at https://developer.spotify.com/dashboard, add the redirect URI
 * http://127.0.0.1:5173/ (Spotify no longer accepts "localhost"), and put the Client ID in
 * .env.local as VITE_SPOTIFY_CLIENT_ID=...
 */

const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID?.trim() || '';
/**
 * Permissions the game asks for:
 * - see what's playing and your devices (now-playing card, picking a device)
 * - start playback (music select)
 * - read your top tracks and playlists (music select)
 */
const SCOPE_LIST = [
  'user-read-currently-playing',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-top-read',
  'playlist-read-private',
  'playlist-read-collaborative',
];
const SCOPES = SCOPE_LIST.join(' ');
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';

const TOKENS_KEY = 'spotify.tokens';
const VERIFIER_KEY = 'spotify.pkce.verifier';
const STATE_KEY = 'spotify.pkce.state';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires */
  expiresAt: number;
  /** Space-separated permissions this session was granted */
  scope?: string;
}

export function isConfigured(): boolean {
  return CLIENT_ID.length > 0;
}

/** Must match the redirect URI registered in the Spotify dashboard exactly */
function redirectUri(): string {
  return `${location.origin}${location.pathname}`;
}

function randomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function loadTokens(): StoredTokens | null {
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    return raw ? (JSON.parse(raw) as StoredTokens) : null;
  } catch {
    return null;
  }
}

function saveTokens(json: {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
}): void {
  const previous = loadTokens();
  const tokens: StoredTokens = {
    accessToken: json.access_token,
    // Spotify doesn't always send a new refresh token; keep the old one if not
    refreshToken: json.refresh_token ?? previous?.refreshToken ?? '',
    expiresAt: Date.now() + json.expires_in * 1000,
    scope: json.scope ?? previous?.scope ?? '',
  };
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
}

export function hasSession(): boolean {
  return loadTokens() !== null;
}

/**
 * True if this session was granted every permission the game now asks for. Sessions from
 * before music select was added only have the now-playing ones and need to sign in again.
 */
export function hasAllScopes(): boolean {
  const granted = new Set((loadTokens()?.scope ?? '').split(' '));
  return SCOPE_LIST.every((s) => granted.has(s));
}

/** Sends the browser to Spotify's sign-in page. */
export async function login(): Promise<void> {
  if (!isConfigured()) throw new Error('VITE_SPOTIFY_CLIENT_ID is not set');
  const verifier = randomString(64);
  const state = randomString(16);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  sessionStorage.setItem(STATE_KEY, state);
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    scope: SCOPES,
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: await codeChallenge(verifier),
    state,
  });
  location.assign(`${AUTHORIZE_URL}?${params.toString()}`);
}

export function logout(): void {
  localStorage.removeItem(TOKENS_KEY);
}

/**
 * Finishes sign-in when Spotify redirects back with ?code=... Returns true if a new
 * session was created. Always removes the code from the address bar.
 */
export async function handleRedirect(): Promise<boolean> {
  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  const error = params.get('error');
  if (!code && !error) return false;

  const cleanUrl = `${location.origin}${location.pathname}${location.hash}`;
  history.replaceState(null, '', cleanUrl);

  const expectedState = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  if (error || !code || !verifier || params.get('state') !== expectedState) return false;

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      client_id: CLIENT_ID,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) return false;
  saveTokens(await response.json());
  return true;
}

/** A valid access token, refreshed if it's about to expire; null if signed out. */
export async function getAccessToken(forceRefresh = false): Promise<string | null> {
  const tokens = loadTokens();
  if (!tokens) return null;
  if (!forceRefresh && tokens.expiresAt - Date.now() > 60_000) return tokens.accessToken;
  if (!tokens.refreshToken) return null;

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken,
      client_id: CLIENT_ID,
    }),
  });
  if (!response.ok) {
    // Refresh token revoked or expired: sign out so the player can reconnect
    logout();
    return null;
  }
  saveTokens(await response.json());
  return loadTokens()?.accessToken ?? null;
}
