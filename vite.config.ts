import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    // Spotify sign-in only accepts the loopback IP (not "localhost") as a local redirect,
    // so serve on 127.0.0.1 and open the game at http://127.0.0.1:5173/
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    open: false,
  },
});
