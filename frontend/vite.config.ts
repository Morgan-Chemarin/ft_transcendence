// this file in frontend/ allow us to use the hot reload of Vite and docker
/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Proxy provisoire : le front appelle /auth (meme origine que :5173) et Vite
// relaie vers le backend. Partage entre `vite dev` (server) et `vite preview`
// (preview) — preview n'herite PAS de server.proxy. A remplacer par un reverse
// proxy nginx en prod.
const proxy = {
  "/auth": { target: "http://backend:3000", changeOrigin: true },
  "/users": { target: "http://backend:3000", changeOrigin: true },
  "/friends": { target: "http://backend:3000", changeOrigin: true },
  "/chat": { target: "http://backend:3000", changeOrigin: true },
  "/replay": { target: "http://backend:3000", changeOrigin: true },
  // WebSocket (Socket.IO): the client uses io() without a hardcoded host, so it
  // connects to the page origin. In prod that origin is nginx (which proxies
  // /socket.io); in dev it is this Vite server, so we need the same proxy here
  // or the WebSocket breaks in dev. ws:true enables the upgrade handshake.
  "/socket.io": { target: "http://backend:3000", ws: true },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    watch: {
      usePolling: true,
    },
    proxy,
  },
  preview: {
    host: "0.0.0.0",
    port: 5173,
    proxy,
  },
  test: {
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/tests/**",
    ],
  }
});
