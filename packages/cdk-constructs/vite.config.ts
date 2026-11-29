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
      devExports: "development",
      customExports(packageExports, context) {
        if (context.isPublish) {
          return packageExports;
        }

        const entry = packageExports["."];
        if (!entry || typeof entry !== "object" || !("development" in entry)) {
          return packageExports;
        }

        // `import` is ahead of `default` so Node, tsx, and tsgolint resolve the
        // TypeScript source when dist/ has not been built yet.
        packageExports["."] = {
          development: entry.development,
          import: entry.development,
          default: entry.default,
        };
        return packageExports;
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
