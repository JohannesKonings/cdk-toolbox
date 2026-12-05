import { base, blockPackageJson } from "@jaykingson/vite-plus-base/bingo";

const cdkPreflightRange = "^1.20.19";

export const blockCdkPreflight = base.createBlock({
  about: {
    name: "CDK Preflight",
  },
  produce() {
    return {
      extensions: [
        blockPackageJson({
          properties: {
            devDependencies: {
              "cdk-preflight": cdkPreflightRange,
            },
          },
        }),
      ],
    };
  },
});
