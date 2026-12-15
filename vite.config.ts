import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const serverPort = Number(process.env.PORT ?? 3000);
// Use 127.0.0.1, not "localhost": on macOS "localhost" can resolve to IPv6 (::1) first and
// reach a different app on the same port, which breaks the WebSocket upgrade.
const serverUrl = `http://127.0.0.1:${serverPort}`;

export default defineConfig({
  root: path.resolve(__dirname, 'client'),
  publicDir: path.resolve(__dirname, 'client/public'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@shared': path.resolve(__dirname, 'shared') },
  },
  server: {
    port: 5173,
    // In development the Vite dev server proxies the API and WebSocket traffic to Express,
    // so the browser always talks to a single origin – exactly like production.
    proxy: {
      '/api': serverUrl,
      '/socket.io': { target: serverUrl, ws: true },
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist/client'),
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});
