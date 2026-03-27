import { defineConfig } from "vite";

export default defineConfig({
  // Use the automatic JSX runtime so files don't need `import React from "react"` for JSX.
  esbuild: {
    jsx: "automatic"
  },
  server: {
    host: "0.0.0.0",
    port: 5173
  }
});