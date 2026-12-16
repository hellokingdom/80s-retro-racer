/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Spotify app Client ID (put it in .env.local, which git ignores) */
  readonly VITE_SPOTIFY_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Short git commit hash injected at build/dev time by pwa/vitePlugin.ts */
declare const __APP_COMMIT__: string;
/** Unique build identifier (commit + build timestamp) for reliable update detection */
declare const __APP_BUILD__: string;
