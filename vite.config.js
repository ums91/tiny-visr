import { defineConfig } from "vite";

export default defineConfig({
  base: "/tiny-visr/",
  server: { proxy: { "/adsb": { target: "https://api.adsb.lol", changeOrigin: true, rewrite: p => p.replace(/^\/adsb/, "") } } },
  build: { outDir: "dist", sourcemap: true }
});