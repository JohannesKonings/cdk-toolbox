import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { base, blockPackageJson } from "@jaykingson/vite-plus-base/bingo";
import { producePreset } from "bingo-stratum";
import { describe, expect, it } from "vite-plus/test";

import { blockCdkPreflight, cdkToolbox } from "./index.ts";

describe("cdkToolbox", () => {
  it("declares cdk-preflight through the shared Package JSON block", () => {
    const preset = cdkToolbox();
    const creation = blockCdkPreflight.produce({
      options: { preset: "cdk-toolbox" },
    });
    const [extension] = creation.extensions ?? [];

    expect(preset.about?.name).toBe("cdk-toolbox");
    expect(preset.blocks).toContain(blockCdkPreflight);
    expect(preset.blocks).toContain(blockPackageJson);
    expect(extension?.block).toBe(blockPackageJson);
    expect(extension?.props).toEqual({
      properties: {
        devDependencies: {
          "cdk-preflight": "^1.20.19",
        },
      },
    });
  });

  it("writes the caret range into a fixture app that does not have cdk-preflight", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "cdk-toolbox-bingo-"));

    try {
      const packageJson = await produceFixture(directory, {
        name: "fixture-app",
        private: true,
      });

      expect(packageJson.devDependencies?.["cdk-preflight"]).toBe("^1.20.19");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("leaves an existing cdk-preflight specifier in place", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "cdk-toolbox-bingo-"));

    try {
      const packageJson = await produceFixture(directory, {
        name: "fixture-app",
        private: true,
        devDependencies: {
          "cdk-preflight": "catalog:",
        },
      });

      expect(packageJson.devDependencies?.["cdk-preflight"]).toBe("catalog:");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});

async function produceFixture(directory: string, packageJson: Record<string, unknown>) {
  const source = `${JSON.stringify(packageJson, null, 2)}\n`;
  await writeFile(path.join(directory, "package.json"), source);

  const files = { "package.json": [source] as [string] };
  if (!base.prepare) {
    throw new Error("vite-plus-base bingo base has no prepare().");
  }

  const options = base.prepare({
    files,
    log: () => undefined,
    options: { directory, name: "fixture-app" },
    take: () => {
      throw new Error("bingo tests do not prompt.");
    },
  });
  const creation = producePreset(cdkToolbox(), {
    files,
    mode: "transition",
    offline: true,
    options,
    refinements: {
      extensions: [
        blockPackageJson({
          properties: { packageOnly: true },
        } as Parameters<typeof blockPackageJson>[0]),
      ],
    },
  });

  return JSON.parse(readCreatedFile(creation.files?.["package.json"])) as {
    devDependencies?: Record<string, string>;
  };
}

function readCreatedFile(file: unknown) {
  if (typeof file === "string") {
    return file;
  }

  if (Array.isArray(file) && typeof file[0] === "string") {
    return file[0];
  }

  throw new Error("Package JSON block did not write package.json.");
}
