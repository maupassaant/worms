import path from "node:path";
import os from "node:os";
import { defineConfig } from "vitest/config";

const tmp = path.join(os.tmpdir(), `worms-test-${process.pid}`);

export default defineConfig({
  resolve: { alias: { "@": path.resolve("src"), "@root": path.resolve(".") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 120_000,
    hookTimeout: 120_000,
    // Base Postgres embarquée en mémoire, une par fichier de test ; aucune latence simulée.
    env: { WORMS_DB: "memory", WORMS_DEMO_PACE: "0", WORMS_STORAGE_DIR: path.join(tmp, "storage"), WORMS_DATA_DIR: path.join(tmp, "data"), ANTHROPIC_API_KEY: "", VOYAGE_API_KEY: "", DATABASE_URL: "" },
  },
});
