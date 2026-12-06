import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { fileURLToPath } from "node:url";

import { base, blockPackageJson } from "@jaykingson/vite-plus-base/bingo";
import { assertPluginContract } from "@jaykingson/vite-plus-base/testing";
import { producePreset } from "bingo-stratum";
import { describe, expect, it } from "vite-plus/test";

import cdkToolboxPlugin from "../vite-plus-base.ts";
import { blockCdkApps, blockCdkPreflight, cdkToolbox } from "./index.ts";

describe("cdkToolbox", () => {
  it("matches the vite-plus-base plugin contract", async () => {
    const plugin = await assertPluginContract(cdkToolboxPlugin, {
      packageRoot: fileURLToPath(new URL("../..", import.meta.url)),
    });

    expect(plugin.id).toBe("cdk-toolbox");
    expect(plugin.directories).toEqual(["apps/cdk-app", "apps/cdk-account-setup"]);
    expect(plugin.options?.owner).toMatchObject({
      type: "string",
      default: "owner",
    });
    expect(plugin.options?.owner.message.length).toBeGreaterThan(0);
  });

  it("declares cdk-preflight through the shared Package JSON block", () => {
    const preset = cdkToolbox();
    const creation = blockCdkPreflight.produce({
      options: { preset: "cdk-toolbox" },
    });
    const [extension] = creation.extensions ?? [];

    expect(preset.about?.name).toBe("cdk-toolbox");
    expect(preset.blocks).toContain(blockCdkPreflight);
    expect(preset.blocks).toContain(blockCdkApps);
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

  it("writes the cdk app when the package name is cdk-app", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "cdk-toolbox-bingo-"));

    try {
      const first = await produceCreation(directory, {
        name: "cdk-app",
        private: true,
        type: "module",
      });
      const packageJson = JSON.parse(fileText(first.files, "package.json")) as {
        devDependencies?: Record<string, string>;
      };

      expect(fileText(first.files, "cdk.json")).toContain('"app": "node bin/app.ts"');
      expect(fileText(first.files, "bin/app.ts")).toContain("CdkAppStack");
      expect(fileText(first.files, "lib/cdk-app-stack.ts")).toContain("class CdkAppStack");
      expect(fileText(first.files, "vite.config.ts")).toContain('command: "cdk synth"');
      expect(fileText(first.files, "vite.config.ts")).toContain('command: "cdk diff"');
      expect(fileText(first.files, "vite.config.ts")).toContain('command: "cdk deploy --all"');
      expect(fileText(first.files, "vite.config.ts")).toContain('"check-synth"');
      expect(fileText(first.files, "vite.config.ts")).toContain('command: "vp run check-synth"');
      expect(fileText(first.files, "vite.config.ts")).toContain('owner: "owner"');
      expect(packageJson.devDependencies?.["aws-cdk"]).toBe("2.1144.0");
      expect(packageJson.devDependencies?.["aws-cdk-lib"]).toBe("2.272.0");
      expect(packageJson.devDependencies?.constructs).toBe("^10.8.1");

      const second = await produceCreation(directory, packageJsonFrom(first.files), first.files);
      expect(fileText(second.files, "bin/app.ts")).toBe(fileText(first.files, "bin/app.ts"));
      expect(fileText(second.files, "cdk.json")).toBe(fileText(first.files, "cdk.json"));
      expect(fileText(second.files, "package.json")).toBe(fileText(first.files, "package.json"));
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("writes account setup parameterized by the GitHub repository", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "cdk-toolbox-bingo-"));

    try {
      const creation = await produceCreation(directory, {
        name: "cdk-account-setup",
        private: true,
        type: "module",
      });

      expect(fileText(creation.files, "lib/account-setup-stack.ts")).toContain(
        "GitHubActionsCdkDeployRole",
      );
      expect(fileText(creation.files, "lib/account-setup-stack.ts")).toContain(
        "token.actions.githubusercontent.com",
      );
      expect(fileText(creation.files, "bin/app.ts")).toContain("githubOwner");
      expect(fileText(creation.files, "lib/github-repository.ts")).toContain("GITHUB_REPOSITORY");
      expect(fileText(creation.files, "lib/github-repository.ts")).toContain('owner: "owner"');
      expect(fileText(creation.files, "lib/account-setup-stack.ts")).toContain(
        'repositoryOwner ?? "owner"',
      );
      expect(fileText(creation.files, "vite.config.ts")).toContain('command: "vp run check-synth"');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("writes the preset owner into the account setup fallback", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "cdk-toolbox-bingo-"));

    try {
      const creation = await produceCreation(
        directory,
        {
          name: "cdk-account-setup",
          private: true,
          type: "module",
        },
        undefined,
        "test-owner",
      );

      expect(fileText(creation.files, "lib/github-repository.ts")).toContain('owner: "test-owner"');
      expect(fileText(creation.files, "lib/account-setup-stack.ts")).toContain(
        'repositoryOwner ?? "test-owner"',
      );
      expect(fileText(creation.files, "lib/github-repository.test.ts")).toContain(
        'owner: "test-owner"',
      );
      expect(fileText(creation.files, "vite.config.ts")).toContain('owner: "test-owner"');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("keeps a catalog specifier for aws-cdk-lib", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "cdk-toolbox-bingo-"));

    try {
      const creation = await produceCreation(directory, {
        name: "cdk-app",
        private: true,
        devDependencies: {
          "aws-cdk-lib": "catalog:",
        },
      });
      const packageJson = JSON.parse(fileText(creation.files, "package.json")) as {
        devDependencies?: Record<string, string>;
      };

      expect(packageJson.devDependencies?.["aws-cdk-lib"]).toBe("catalog:");
      expect(packageJson.devDependencies?.["aws-cdk"]).toBe("2.1144.0");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("does not write scaffold files into this repo's account setup package", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "cdk-toolbox-bingo-"));

    try {
      const creation = await produceCreation(directory, {
        name: "@cdk-toolbox/account-setup",
        private: true,
      });

      expect(creation.files?.["cdk.json"]).toBeUndefined();
      expect(creation.files?.bin).toBeUndefined();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});

async function produceFixture(directory: string, packageJson: Record<string, unknown>) {
  const creation = await produceCreation(directory, packageJson);
  return JSON.parse(fileText(creation.files, "package.json")) as {
    devDependencies?: Record<string, string>;
  };
}

async function produceCreation(
  directory: string,
  packageJson: Record<string, unknown>,
  existingFiles?: Record<string, unknown>,
  owner?: string,
) {
  const source = `${JSON.stringify(packageJson, null, 2)}\n`;
  await writeFile(path.join(directory, "package.json"), source);

  const files = (existingFiles ?? { "package.json": [source] as [string] }) as never;
  if (!base.prepare) {
    throw new Error("vite-plus-base bingo base has no prepare().");
  }

  const options = base.prepare({
    files,
    log: () => undefined,
    options: {
      directory,
      ...(typeof packageJson.name === "string" ? { name: packageJson.name } : {}),
    },
    take: () => {
      throw new Error("bingo tests do not prompt.");
    },
  });
  return producePreset(cdkToolbox(owner === undefined ? undefined : { owner }), {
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
}

function packageJsonFrom(files: Record<string, unknown> | undefined) {
  return JSON.parse(fileText(files, "package.json")) as Record<string, unknown>;
}

function fileText(files: Record<string, unknown> | undefined, filePath: string) {
  const direct = files?.[filePath];
  if (direct !== undefined) {
    return readCreatedFile(direct);
  }

  let current: unknown = files;
  for (const part of filePath.split("/")) {
    if (!current || typeof current !== "object") {
      throw new Error(`Package JSON block did not write ${filePath}.`);
    }
    current = (current as Record<string, unknown>)[part];
  }
  return readCreatedFile(current);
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
