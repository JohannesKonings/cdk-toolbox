import { produceTemplate, type Template } from "bingo";
import { createBase } from "bingo-stratum";
import { describe, expect, it } from "vite-plus/test";

import { CDK_PREFLIGHT_VERSION } from "./cdk-preflight-version.ts";
import { createCdkPreflightBlock } from "./create-cdk-preflight-block.ts";

const base = createBase({ options: {} });
const template = base.createStratumTemplate({
  about: {
    name: "CDK Preflight",
  },
  presets: [
    base.createPreset({
      about: { name: "Default" },
      blocks: [createCdkPreflightBlock(base)],
    }),
  ],
}) as unknown as Template;

const factoryEntry = `#!/usr/bin/env node
import { Tags } from "aws-cdk-lib";
import { createCdkApp } from "../lib/cdk-app.ts";

const app = createCdkApp();
Tags.of(app).add("scope", "application");
`;

const factoryModule = `import { App } from "aws-cdk-lib";

export function createCdkApp(): App {
  return new App();
}
`;

function packageJson(awsCdkLib: string) {
  return `${JSON.stringify(
    {
      name: "@fixture/cdk-app",
      private: true,
      devDependencies: {
        "aws-cdk-lib": awsCdkLib,
        constructs: "^10.8.1",
      },
    },
    null,
    2,
  )}\n`;
}

function fixture(awsCdkLib = "2.272.0") {
  return {
    "pnpm-workspace.yaml": "packages:\n  - apps/*\n",
    apps: {
      "cdk-app": {
        "package.json": packageJson(awsCdkLib),
        "cdk.json": `${JSON.stringify({ app: "tsx bin/app.ts" })}\n`,
        bin: {
          "app.ts": factoryEntry,
        },
        lib: {
          "cdk-app.ts": factoryModule,
        },
      },
      constructs: {
        "package.json": `${JSON.stringify(
          {
            name: "@fixture/constructs",
            devDependencies: { "aws-cdk-lib": "2.272.0" },
          },
          null,
          2,
        )}\n`,
      },
    },
  };
}

async function applyBlock(
  files: Record<string, unknown>,
  mode: "setup" | "transition" = "transition",
) {
  return produceTemplate(template, {
    mode,
    options: { preset: "default" },
    files,
  } as unknown as Parameters<typeof produceTemplate>[1]);
}

function readNested(files: Record<string, unknown> | undefined, segments: string[]) {
  let current: unknown = files;
  for (const segment of segments) {
    if (!current || typeof current !== "object" || Array.isArray(current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === "string" ? current : undefined;
}

function mergeFiles(
  existing: Record<string, unknown>,
  produced: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!produced) {
    return existing;
  }

  const next: Record<string, unknown> = { ...existing };
  for (const [key, value] of Object.entries(produced)) {
    if (typeof value === "string") {
      next[key] = value;
      continue;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const child = existing[key];
      next[key] = mergeFiles(
        child && typeof child === "object" && !Array.isArray(child)
          ? (child as Record<string, unknown>)
          : {},
        value as Record<string, unknown>,
      );
    }
  }
  return next;
}

describe("CDK Preflight block", () => {
  it("adds cdk-preflight and Preflight.apply(app) to a CDK app that builds the app in a factory", async () => {
    const creation = await applyBlock(fixture());
    const packageText = readNested(creation.files, ["apps", "cdk-app", "package.json"]);
    const entry = readNested(creation.files, ["apps", "cdk-app", "bin", "app.ts"]);
    const factory = readNested(creation.files, ["apps", "cdk-app", "lib", "cdk-app.ts"]);
    const constructs = readNested(creation.files, ["apps", "constructs", "package.json"]);
    const doc = readNested(creation.files, ["docs", "agents", "cdk-preflight.md"]);

    expect(packageText).toContain(`"cdk-preflight": "${CDK_PREFLIGHT_VERSION}"`);
    expect(JSON.parse(packageText ?? "{}").devDependencies["aws-cdk-lib"]).toBe("2.272.0");
    expect(entry).toContain(`import { Preflight } from "cdk-preflight";`);
    expect(entry).toContain("const app = createCdkApp();\nPreflight.apply(app);");
    expect(entry?.match(/Preflight\.apply\(/g)).toHaveLength(1);
    expect(factory).toBeUndefined();
    expect(constructs).toBeUndefined();
    expect(doc).toContain("Preflight.apply(app, { enforce: false })");
    expect(doc).toContain('exclude: ["pf-logs-filter-pattern-bracket"]');
    expect(doc).toContain("cdk-preflight::");
    expect(doc).toContain("fails `cdk synth`");
    expect(creation.scripts?.[0]).toMatchObject({ commands: ["vp install"] });
  });

  it("leaves an applied CDK app unchanged on the next bingo run", async () => {
    const first = await applyBlock(fixture());
    const second = await applyBlock(mergeFiles(fixture(), first.files as Record<string, unknown>));

    expect(second.files).toBeUndefined();
    expect(second.scripts).toBeUndefined();
  });

  it("skips a CDK app whose aws-cdk-lib is older than 2.267.0", async () => {
    const creation = await applyBlock(fixture("2.200.0"));

    expect(readNested(creation.files, ["apps", "cdk-app", "package.json"])).toBeUndefined();
    expect(readNested(creation.files, ["apps", "cdk-app", "bin", "app.ts"])).toBeUndefined();
    expect(creation.suggestions?.join("\n")).toContain("@fixture/cdk-app");
    expect(creation.suggestions?.join("\n")).toContain("2.200.0");
    expect(creation.suggestions?.join("\n")).toContain("2.267.0");
  });
});
