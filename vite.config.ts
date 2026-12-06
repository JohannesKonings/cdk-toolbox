import { defineWorkspaceConfig } from "@jaykingson/vite-plus-base";

export default defineWorkspaceConfig({
  pack: {
    entry: {
      "bingo-blocks": "src/bingo-blocks/index.ts",
      "vite-plus-base": "src/vite-plus-base.ts",
    },
    deps: {
      onlyBundle: false,
    },
    // oxc declarations require isolatedDeclarations. BingoBlock is not
    // assignable to the stratum block base.createBlock returns, so the
    // published types point at the TypeScript source instead.
    dts: false,
  },
  bingo: {
    blockPackageJson: {
      name: "@jaykingson/cdk-toolbox",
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
