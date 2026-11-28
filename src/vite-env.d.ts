/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Spotify app Client ID (put it in .env.local, which git ignores) */
  readonly VITE_SPOTIFY_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
