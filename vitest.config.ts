import { defineConfig } from "vitest/config";

// separate from vite.config.ts, which points the root at web/
export default defineConfig({
  test: { include: ["test/**/*.test.ts"] },
});
