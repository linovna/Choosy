import { defineConfig } from "vitest/config";

// Without a browser, on purpose: what needs one does not belong here.
export default defineConfig({ test: { globals: true, restoreMocks: true, environment: "node", include: ["src/**/*.test.ts"] } });
