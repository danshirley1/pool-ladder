import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Runs against the local Supabase stack (`npm run db:start`). Wipes data. */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./src/test/empty.ts", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.itest.ts"],
    fileParallelism: false,
    setupFiles: ["./src/test/load-env.ts"],
  },
});
