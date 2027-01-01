import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { serviceWorker } from './pwa/vitePlugin';

export default defineConfig(({ mode }) => ({
  base: './',
  // Installable app: writes dist/sw.js, which caches the game and spots new deploys
  plugins: [serviceWorker()],
  build: {
    rollupOptions: {
      // The game, and the asset gallery (gallery.html) for reviewing art
      input: {
        main: resolve(__dirname, 'index.html'),
        ...(mode === 'app' ? {} : { gallery: resolve(__dirname, 'gallery.html') }),
      },
    },
    // `--mode app` builds the game for the store app (see src/app.ts and capacitor.config.ts)
    outDir: mode === 'app' ? 'dist-app' : 'dist',
  },
  server: {
    // Listen on all network interfaces (0.0.0.0) so other devices on the LAN can connect.
    // Spotify sign-in only accepts the loopback IP (not "localhost") as a local redirect,
    // so on this machine still open the game at http://127.0.0.1:5173/
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // (So a phone can use the Mac's own name)
    allowedHosts: ['.local'],
    open: false,
  },
}));
