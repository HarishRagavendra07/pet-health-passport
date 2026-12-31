import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// The same address as version 1, so the browser finds the old records.
const server = { host: '127.0.0.1', port: Number(process.env.PORT) || 8000, strictPort: true };

export default defineConfig({
  publicDir: 'static',
  preview: server,
  plugins: [
    svelte(),
    // Saves every file of the app, the text reader included, for use offline.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // src/main.ts registers it
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{html,js,css,svg,jpg,json,woff2,gz}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
});
