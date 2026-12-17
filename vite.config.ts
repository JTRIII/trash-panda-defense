import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the built game also works inside Capacitor (file:// style URLs).
  base: './',
  server: {
    // host: true makes the dev server listen on your local network,
    // so your phone (on the same Wi-Fi) can open it.
    host: true,
    port: 5173,
  },
  build: {
    // Phaser is big; this just silences the "chunk is large" warning.
    chunkSizeWarningLimit: 2000,
  },
});
