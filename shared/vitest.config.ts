import { defineConfig } from "vitest/config";

// Without a browser, on purpose: what needs one does not belong here.
export default defineConfig({ test: { globals: true, restoreMocks: true, environment: "node", maxWorkers: 4, include: ["src/**/*.test.ts"], setupFiles: "../scripts/note-modules.cjs" } });
