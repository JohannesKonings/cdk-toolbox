import { base, blockPackageJson } from "@jaykingson/vite-plus-base/bingo";

/**
 * Versions already used by this repo's CDK apps. Package-scoped bingo writes a
 * missing name as a devDependency range. An existing specifier, including
 * `catalog:`, is left alone. Package scope cannot add catalog pins.
 */
const CDK_DEV_DEPENDENCIES = {
  "aws-cdk": "2.1144.0",
  "aws-cdk-lib": "2.272.0",
  constructs: "^10.8.1",
} as const;

const CDK_APP_PACKAGE = "cdk-app";
const ACCOUNT_SETUP_PACKAGE = "cdk-account-setup";

/**
 * Directories setup creates. The package name is the directory basename, which
 * is what selects the scaffold. This repo's own apps use different names, so a
 * bingo run here still only adds the CDK devDependencies.
 */
export const CDK_APP_DIRECTORY = "apps/cdk-app";
export const ACCOUNT_SETUP_DIRECTORY = "apps/cdk-account-setup";

type ScaffoldPackage = typeof CDK_APP_PACKAGE | typeof ACCOUNT_SETUP_PACKAGE;

export const blockCdkApps = base.createBlock({
  about: {
    name: "CDK Apps",
  },
  produce({ options }) {
    const extensions = [
      blockPackageJson({
        properties: {
          devDependencies: { ...CDK_DEV_DEPENDENCIES },
        },
      }),
    ];
    const name = "name" in options && typeof options.name === "string" ? options.name : undefined;
    const scaffold = scaffoldPackage(name);
    if (!scaffold) {
      return { extensions };
    }

    return {
      extensions,
      files: scaffold === CDK_APP_PACKAGE ? cdkAppFiles() : accountSetupFiles(),
    };
  },
});

function scaffoldPackage(name: string | undefined): ScaffoldPackage | undefined {
  if (name === CDK_APP_PACKAGE || name === ACCOUNT_SETUP_PACKAGE) {
    return name;
  }
  return undefined;
}

function cdkAppFiles() {
  return {
    ".gitignore": "cdk.out\n",
    "cdk.json": cdkJson(),
    "vite.config.ts": applicationConfig(),
    bin: {
      "app.ts": CDK_APP_BIN,
    },
    lib: {
      "cdk-app-stack.ts": CDK_APP_STACK,
      "cdk-app-stack.test.ts": CDK_APP_STACK_TEST,
    },
  };
}

function accountSetupFiles() {
  return {
    ".gitignore": "cdk.out\n",
    "cdk.json": cdkJson(),
    "vite.config.ts": applicationConfig(),
    bin: {
      "app.ts": ACCOUNT_SETUP_BIN,
    },
    lib: {
      "account-setup-stack.ts": ACCOUNT_SETUP_STACK,
      "account-setup-stack.test.ts": ACCOUNT_SETUP_STACK_TEST,
    },
  };
}

function cdkJson() {
  return `${JSON.stringify(
    {
      app: "node bin/app.ts",
      requireApproval: "never",
      // Keeps the synthesized template free of the AWS::CDK::Metadata resource.
      versionReporting: false,
      context: {
        "@aws-cdk/core:target-partitions": ["aws", "aws-cn"],
      },
    },
    null,
    2,
  )}\n`;
}

function applicationConfig() {
  return `import cdkToolbox from "@jaykingson/cdk-toolbox/vite-plus-base";
import { defineApplicationConfig } from "@jaykingson/vite-plus-base";

export default defineApplicationConfig({
  bingo: {
    plugins: [cdkToolbox.preset()],
  },
  run: {
    tasks: {
      synth: {
        command: "cdk synth",
        cache: false,
      },
      diff: {
        command: "cdk diff",
        cache: false,
      },
      deploy: {
        command: "cdk deploy --all",
        cache: false,
      },
      "check-synth": {
        command: "cdk synth",
        cache: false,
      },
      "check-all": {
        command: "vp run check-synth",
        cache: false,
      },
    },
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/.git/**", "cdk.out/**"],
    passWithNoTests: true,
  },
});
`;
}

const CDK_APP_BIN = `#!/usr/bin/env node
import { App } from "aws-cdk-lib";

import { CdkAppStack } from "../lib/cdk-app-stack.ts";

const app = new App({ analyticsReporting: false });
new CdkAppStack(app, "CdkAppStack");
`;

const CDK_APP_STACK = `import { Stack } from "aws-cdk-lib";

export class CdkAppStack extends Stack {}
`;

const CDK_APP_STACK_TEST = `import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";

import { CdkAppStack } from "./cdk-app-stack.ts";

describe("CdkAppStack", () => {
  it("synthesizes no resources", () => {
    const app = new App({ analyticsReporting: false });
    const stack = new CdkAppStack(app, "CdkAppStack");
    const template = Template.fromStack(stack);

    expect(template.toJSON().Resources ?? {}).toEqual({});
  });
});
`;

const ACCOUNT_SETUP_BIN = `#!/usr/bin/env node
import { App } from "aws-cdk-lib";

import { AccountSetupStack } from "../lib/account-setup-stack.ts";

const app = new App({ analyticsReporting: false });
new AccountSetupStack(app, "AccountSetupStack");
`;

const ACCOUNT_SETUP_STACK = `import { Stack } from "aws-cdk-lib";

export class AccountSetupStack extends Stack {}
`;

const ACCOUNT_SETUP_STACK_TEST = `import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";

import { AccountSetupStack } from "./account-setup-stack.ts";

describe("AccountSetupStack", () => {
  it("synthesizes no resources", () => {
    const app = new App({ analyticsReporting: false });
    const stack = new AccountSetupStack(app, "AccountSetupStack");
    const template = Template.fromStack(stack);

    expect(template.toJSON().Resources ?? {}).toEqual({});
  });
});
`;
