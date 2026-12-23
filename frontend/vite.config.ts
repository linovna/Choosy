import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { prerenderLanding } from "./prerender.ts";

// The address of the site, as in backend/app/api/link_preview.py. Without Vercel, it is not known when building.
const domain = process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_BRANCH_URL : process.env.VERCEL_PROJECT_PRODUCTION_URL;
const shareImage: Plugin = {
  name: "share-image",
  transformIndexHtml: (html) => (domain ? html.replace('content="/share.png"', `content="https://${domain}/share.png"`) : html),
};

export default defineConfig({
  plugins: [react(), tailwindcss(), shareImage, prerenderLanding()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Only Vercel counts the visits: elsewhere the script does not exist.
  define: { "import.meta.env.VITE_ON_VERCEL": JSON.stringify(process.env.VERCEL === "1") },
  build: {
    rolldownOptions: {
      output: {
        // React and its router change less often than the app: a visitor who comes back keeps them in the cache.
        // Together with the app, the first file passed the 500 kB that Vite warns about.
        codeSplitting: {
          groups: [{ name: "react", test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ }],
        },
      },
    },
  },
  server: {
    // Same origin in development and production: the browser only ever sees /api.
    proxy: { "/api": { target: process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000", changeOrigin: true } },
  },
  test: {
    globals: true,
    restoreMocks: true,
    // Several sessions work on the same computer: more processes cost more without ending sooner.
    maxWorkers: 4,
    // For the same reason. Longer than the wait for an element, whose message says what is missing: src/test/setup.ts.
    testTimeout: 30_000,
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    projects: [
      { extends: true, test: { name: "pages", include: ["src/**/*.test.tsx"] } },
      // Short files, which share their process: starting a page for each took a third of the time.
      { extends: true, test: { name: "functions", include: ["src/**/*.test.ts"], isolate: false } },
    ],
  },
});
