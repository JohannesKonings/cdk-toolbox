import { describe, expect, it } from "vite-plus/test";

import { blockCdkPreflight } from "./blockCdkPreflight.ts";

function cdkPreflightRange(creation: ReturnType<typeof blockCdkPreflight.produce>) {
  const [extension] = creation.extensions;

  return extension?.props.properties?.devDependencies?.["cdk-preflight"];
}

describe("blockCdkPreflight", () => {
  it("declares cdk-preflight as a caret devDependency range", () => {
    const creation = blockCdkPreflight.produce();

    expect(creation.extensions).toHaveLength(1);
    expect(cdkPreflightRange(creation)).toBe("^1.20.19");
  });

  it("declares the same range when produced again", () => {
    const first = cdkPreflightRange(blockCdkPreflight.produce());
    const second = cdkPreflightRange(blockCdkPreflight.produce());

    expect(second).toBe(first);
  });

  it("does not patch CDK app source or cdk.json", () => {
    const creation = blockCdkPreflight.produce();

    expect(creation).not.toHaveProperty("files");
    expect(creation).not.toHaveProperty("scripts");
  });
});
