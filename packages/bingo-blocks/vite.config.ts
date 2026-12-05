import { fileURLToPath } from "node:url";

import { defineConfig } from "vite-plus";

const vitePlusBaseBingo = fileURLToPath(
  new URL("./src/testing/vite-plus-base-bingo.ts", import.meta.url),
);

export default defineConfig({
  resolve: {
    alias: {
      "@jaykingson/vite-plus-base/bingo": vitePlusBaseBingo,
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
