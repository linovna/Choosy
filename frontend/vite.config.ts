import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { prerenderLanding } from "./prerender";

export default defineConfig({
  plugins: [react(), tailwindcss(), prerenderLanding()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Only Vercel counts the visits: elsewhere the script does not exist.
  define: { "import.meta.env.VITE_ON_VERCEL": JSON.stringify(process.env.VERCEL === "1") },
  server: {
    // Same origin in development and production: the browser only ever sees /api.
    proxy: { "/api": { target: process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000", changeOrigin: true } },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
    restoreMocks: true,
    // Several sessions work on the same computer: more processes cost more without ending sooner.
    maxWorkers: 4,
  },
});
