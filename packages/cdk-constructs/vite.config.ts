import { defineLibraryConfig } from "@jaykingson/vite-plus-base";

export default defineLibraryConfig({
  pack: {
    entry: {
      index: "src/index.ts",
    },
    deps: {
      onlyBundle: false,
    },
    exports: {
      // Dev-only condition. `vp pack` also writes publishConfig.exports at dist.
      devExports: "development",
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
