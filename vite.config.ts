import { fileURLToPath } from "node:url";

import { defineWorkspaceConfig } from "@jaykingson/vite-plus-base";

// `@jaykingson/vite-plus-base/bingo` is not exported yet. Root `vp test` loads
// package tests with this config, so the stand-in has to resolve here too.
const vitePlusBaseBingo = fileURLToPath(
  new URL("./packages/bingo-blocks/src/testing/vite-plus-base-bingo.ts", import.meta.url),
);

export default defineWorkspaceConfig({
  resolve: {
    alias: {
      "@jaykingson/vite-plus-base/bingo": vitePlusBaseBingo,
    },
  },
  bingo: {
    blockPackageJson: {
      name: "cdk-toolbox",
    },
    blockAgentSkills: {
      glossaryMap: {
        root: {
          glossary: "GLOSSARY.md",
          adr: "docs/adr",
        },
        "cdk-account-setup": {
          glossary: "apps/cdk-account-setup/GLOSSARY.md",
          adr: "docs/adr",
        },
        "cdk-app-ephemeral": {
          glossary: "apps/cdk-app-ephemeral/GLOSSARY.md",
          adr: "docs/adr",
        },
        "cdk-app-non-ephemeral": {
          glossary: "apps/cdk-app-non-ephemeral/GLOSSARY.md",
          adr: "docs/adr",
        },
        "cdk-constructs": {
          glossary: "packages/cdk-constructs/GLOSSARY.md",
          adr: "docs/adr",
        },
      },
    },
  },
  lint: {
    ignorePatterns: ["dist/**", "cdk.out/**"],
  },
});
