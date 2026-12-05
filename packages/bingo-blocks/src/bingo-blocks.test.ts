import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

describe("@cdk-toolbox/bingo-blocks", () => {
  it("marks its package root for vite-plus-base block discovery", () => {
    const packageJson = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    ) as {
      name: string;
      vitePlusBase: { blocks: string };
    };

    expect(packageJson.name).toBe("@cdk-toolbox/bingo-blocks");
    expect(packageJson.vitePlusBase).toEqual({ blocks: "." });
  });
});
