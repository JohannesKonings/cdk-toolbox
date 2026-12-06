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

/** Fallback already written into the account-setup scaffold. Create passes a replacement. */
export const DEFAULT_CDK_OWNER = "owner";

/**
 * Directories setup creates. The package name is the directory basename, which
 * is what selects the scaffold. This repo's own apps use different names, so a
 * bingo run here still only adds the CDK devDependencies.
 */
export const CDK_APP_DIRECTORY = "apps/cdk-app";
export const ACCOUNT_SETUP_DIRECTORY = "apps/cdk-account-setup";

type ScaffoldPackage = typeof CDK_APP_PACKAGE | typeof ACCOUNT_SETUP_PACKAGE;

export function createBlockCdkApps(owner: string = DEFAULT_CDK_OWNER) {
  const accountOwner = owner.trim() || DEFAULT_CDK_OWNER;
  return base.createBlock({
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
        files:
          scaffold === CDK_APP_PACKAGE
            ? cdkAppFiles(accountOwner)
            : accountSetupFiles(accountOwner),
      };
    },
  });
}

export const blockCdkApps = createBlockCdkApps();

function scaffoldPackage(name: string | undefined): ScaffoldPackage | undefined {
  if (name === CDK_APP_PACKAGE || name === ACCOUNT_SETUP_PACKAGE) {
    return name;
  }
  return undefined;
}

function cdkAppFiles(owner: string) {
  return {
    ".gitignore": "cdk.out\n",
    "cdk.json": cdkJson(),
    "vite.config.ts": applicationConfig(owner, true),
    bin: {
      "app.ts": CDK_APP_BIN,
    },
    lib: {
      "cdk-app-stack.ts": CDK_APP_STACK,
      "cdk-app-stack.test.ts": CDK_APP_STACK_TEST,
    },
  };
}

function accountSetupFiles(owner: string) {
  return {
    ".gitignore": "cdk.out\n",
    "cdk.json": cdkJson(),
    "vite.config.ts": applicationConfig(owner, true),
    bin: {
      "app.ts": ACCOUNT_SETUP_BIN,
    },
    lib: {
      "account-setup-stack.ts": accountSetupStack(owner),
      "account-setup-stack.test.ts": ACCOUNT_SETUP_STACK_TEST,
      "github-repository.ts": githubRepository(owner),
      "github-repository.test.ts": githubRepositoryTest(owner),
    },
  };
}

function cdkJson() {
  return `${JSON.stringify(
    {
      app: "node bin/app.ts",
      requireApproval: "never",
      context: {
        "@aws-cdk/core:target-partitions": ["aws", "aws-cn"],
      },
    },
    null,
    2,
  )}\n`;
}

function applicationConfig(owner: string, synthCheck: boolean) {
  const checkTasks = synthCheck
    ? `      "check-synth": {
        command: "cdk synth",
        cache: false,
      },
      "check-all": {
        command: "vp run check-synth",
        cache: false,
      },`
    : `      "check-all": {
        command: "echo \\"no checks yet\\"",
        cache: false,
      },`;

  return `import cdkToolbox from "@jaykingson/cdk-toolbox/vite-plus-base";
import { defineApplicationConfig } from "@jaykingson/vite-plus-base";

export default defineApplicationConfig({
  bingo: {
    plugins: [cdkToolbox.preset({ owner: ${JSON.stringify(owner)} })],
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
${checkTasks}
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

const app = new App();
new CdkAppStack(app, "CdkAppStack");
`;

const CDK_APP_STACK = `import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import { Construct } from "constructs";

export class CdkAppStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    new CfnOutput(this, "StackName", {
      value: this.stackName,
      description: "Name of the scaffolded CDK stack.",
    });
  }
}
`;

const CDK_APP_STACK_TEST = `import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, it } from "vite-plus/test";

import { CdkAppStack } from "./cdk-app-stack.ts";

describe("CdkAppStack", () => {
  it("synthesizes without AWS credentials", () => {
    const app = new App();
    const stack = new CdkAppStack(app, "CdkAppStack");
    const template = Template.fromStack(stack);

    template.hasOutput("StackName", {});
  });
});
`;

const ACCOUNT_SETUP_BIN = `#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { App } from "aws-cdk-lib";

import { AccountSetupStack } from "../lib/account-setup-stack.ts";
import { resolveGitHubRepository } from "../lib/github-repository.ts";

const app = new App();
const rootManifest = readRootManifest();
const repository = resolveGitHubRepository({
  contextOwner: app.node.tryGetContext("githubOwner"),
  contextName: app.node.tryGetContext("githubRepo"),
  env: process.env,
  repositoryUrl: rootManifest.repositoryUrl,
  packageName: rootManifest.name,
});

new AccountSetupStack(app, "AccountSetupStack", {
  repositoryOwner: repository.owner,
  repositoryName: repository.name,
});

function readRootManifest(): { name?: string; repositoryUrl?: string } {
  try {
    const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
    const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      name?: unknown;
      repository?: unknown;
    };
    return {
      name: typeof manifest.name === "string" ? manifest.name : undefined,
      repositoryUrl: repositoryUrl(manifest.repository),
    };
  } catch {
    return {};
  }
}

function repositoryUrl(repository: unknown): string | undefined {
  if (typeof repository === "string") {
    return repository;
  }
  if (repository && typeof repository === "object" && "url" in repository) {
    const url = (repository as { url?: unknown }).url;
    return typeof url === "string" ? url : undefined;
  }
  return undefined;
}
`;

function accountSetupStack(owner: string) {
  return `import { Aws, CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import {
  OidcProviderNative,
  PolicyStatement,
  Role,
  WebIdentityPrincipal,
} from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";

const BOOTSTRAP_QUALIFIER = "hnb659fds";
const BOOTSTRAP_REGION = "us-east-1";
const BOOTSTRAP_ROLE_NAMES = [
  "deploy-role",
  "file-publishing-role",
  "image-publishing-role",
  "lookup-role",
  "cfn-exec-role",
] as const;

const GITHUB_OIDC_URL = "https://token.actions.githubusercontent.com";
const GITHUB_OIDC_AUDIENCE = "sts.amazonaws.com";

export type AccountSetupStackProps = StackProps & {
  repositoryOwner?: string;
  repositoryName?: string;
};

export class AccountSetupStack extends Stack {
  constructor(scope: Construct, id: string, props: AccountSetupStackProps = {}) {
    super(scope, id, props);

    const owner = props.repositoryOwner ?? ${JSON.stringify(owner)};
    const name = props.repositoryName ?? "repo";
    const repository = \`\${owner}/\${name}\`;

    const provider = new OidcProviderNative(this, "GitHubProvider", {
      url: GITHUB_OIDC_URL,
      clientIds: [GITHUB_OIDC_AUDIENCE],
    });

    const deployRole = new Role(this, "DeployRole", {
      roleName: "GitHubActionsCdkDeployRole",
      description: \`Allows GitHub Actions from \${repository} to deploy CDK stacks.\`,
      assumedBy: new WebIdentityPrincipal(provider.openIdConnectProviderArn, {
        StringEquals: {
          "token.actions.githubusercontent.com:aud": GITHUB_OIDC_AUDIENCE,
        },
        StringLike: {
          // owner/name subjects. Immutable numeric subjects are a later polish.
          "token.actions.githubusercontent.com:sub": \`repo:\${repository}:*\`,
        },
      }),
    });

    deployRole.addToPolicy(
      new PolicyStatement({
        actions: ["sts:AssumeRole"],
        resources: BOOTSTRAP_ROLE_NAMES.map(
          (roleName) =>
            \`arn:\${Aws.PARTITION}:iam::\${Aws.ACCOUNT_ID}:role/cdk-\${BOOTSTRAP_QUALIFIER}-\${roleName}-\${Aws.ACCOUNT_ID}-\${BOOTSTRAP_REGION}\`,
        ),
      }),
    );

    new CfnOutput(this, "GitHubActionsDeployRoleArn", {
      value: deployRole.roleArn,
      description: "Assume this role from GitHub Actions via OIDC.",
    });
    new CfnOutput(this, "GitHubActionsOidcProviderArn", {
      value: provider.openIdConnectProviderArn,
      description: "GitHub Actions OIDC provider ARN.",
    });
  }
}
`;
}

const ACCOUNT_SETUP_STACK_TEST = `import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";

import { AccountSetupStack } from "./account-setup-stack.ts";

describe("AccountSetupStack", () => {
  it("synthesizes a GitHub OIDC provider and deploy role without AWS credentials", () => {
    const app = new App();
    const stack = new AccountSetupStack(app, "AccountSetupStack", {
      repositoryOwner: "octo",
      repositoryName: "aws-ops",
    });
    const template = Template.fromStack(stack);

    template.resourceCountIs("AWS::IAM::OIDCProvider", 1);
    template.hasResourceProperties("AWS::IAM::Role", {
      RoleName: "GitHubActionsCdkDeployRole",
    });
    expect(JSON.stringify(template.toJSON())).toContain("repo:octo/aws-ops:*");
  });
});
`;

function githubRepository(owner: string) {
  return `const GITHUB_SLUG = /^[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+$/;
const GITHUB_URL = /github\\.com[:/]([^/]+)\\/([^/#?\\s]+?)(?:\\.git)?$/;

export type GitHubRepository = {
  owner: string;
  name: string;
};

export function resolveGitHubRepository(input: {
  contextOwner?: unknown;
  contextName?: unknown;
  env?: Record<string, string | undefined>;
  repositoryUrl?: string;
  packageName?: string;
}): GitHubRepository {
  const context = pair(input.contextOwner, input.contextName);
  if (context) {
    return context;
  }

  const fromEnv = parseSlug(input.env?.GITHUB_REPOSITORY);
  if (fromEnv) {
    return fromEnv;
  }

  const fromUrl = parseRepositoryUrl(input.repositoryUrl);
  if (fromUrl) {
    return fromUrl;
  }

  return { owner: ${JSON.stringify(owner)}, name: input.packageName || "repo" };
}

function pair(owner: unknown, name: unknown): GitHubRepository | undefined {
  if (typeof owner !== "string" || typeof name !== "string") {
    return undefined;
  }
  const trimmedOwner = owner.trim();
  const trimmedName = name.trim();
  if (!trimmedOwner || !trimmedName) {
    return undefined;
  }
  return { owner: trimmedOwner, name: trimmedName };
}

function parseSlug(value: string | undefined): GitHubRepository | undefined {
  const trimmed = value?.trim();
  if (!trimmed || !GITHUB_SLUG.test(trimmed)) {
    return undefined;
  }
  const [owner, name] = trimmed.split("/");
  if (!owner || !name) {
    return undefined;
  }
  return { owner, name };
}

function parseRepositoryUrl(value: string | undefined): GitHubRepository | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  const slug = parseSlug(trimmed);
  if (slug) {
    return slug;
  }
  const match = GITHUB_URL.exec(trimmed);
  const owner = match?.[1];
  const name = match?.[2];
  if (!owner || !name) {
    return undefined;
  }
  return { owner, name };
}
`;
}

function githubRepositoryTest(owner: string) {
  return `import { describe, expect, it } from "vite-plus/test";

import { resolveGitHubRepository } from "./github-repository.ts";

describe("resolveGitHubRepository", () => {
  it("prefers CDK context, then GitHub env, then the repository URL", () => {
    expect(
      resolveGitHubRepository({
        contextOwner: "from-context",
        contextName: "repo",
        env: { GITHUB_REPOSITORY: "from-env/repo" },
        repositoryUrl: "https://github.com/from-url/repo",
      }),
    ).toEqual({ owner: "from-context", name: "repo" });

    expect(
      resolveGitHubRepository({
        env: { GITHUB_REPOSITORY: "from-env/repo" },
        repositoryUrl: "git+https://github.com/from-url/repo.git",
      }),
    ).toEqual({ owner: "from-env", name: "repo" });

    expect(
      resolveGitHubRepository({
        repositoryUrl: "https://github.com/from-url/repo.git",
        packageName: "aws-ops",
      }),
    ).toEqual({ owner: "from-url", name: "repo" });
  });

  it("falls back to the package name so synth still has a subject", () => {
    expect(resolveGitHubRepository({ packageName: "aws-ops" })).toEqual({
      owner: ${JSON.stringify(owner)},
      name: "aws-ops",
    });
  });
});
`;
}
