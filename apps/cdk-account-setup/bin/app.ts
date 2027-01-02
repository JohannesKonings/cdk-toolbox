#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Aspects, Tags } from "aws-cdk-lib";
import { AwsSolutionsChecks, ServerlessChecks } from "cdk-nag";
import {
  ACCOUNT_RESOURCE_SCOPE_TAG_VALUE,
  RESOURCE_SCOPE_TAG_KEY,
} from "../../../lib/resource-tags.ts";
import { GLOBAL_SERVICES_REGION } from "../../../lib/workload-region.ts";
import { AccountFoundationStack } from "../lib/account-foundation-stack.ts";
import { AccountMonitoringStack } from "../lib/account-monitoring-stack.ts";
import { AccountSetupStack } from "../lib/account-setup-stack.ts";
import {
  OPS_AGENT_SPACE_REGION,
  resolveAccountFoundationEnv,
  resolveAccountSetupEnv,
} from "../lib/app-config.ts";
import { createAccountSetupApp } from "../lib/cdk-app.ts";
import { OpsAgentAccountSetupStack } from "../lib/ops-agent-account-setup-stack.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
loadRepoEnv(join(repoRoot, ".env"));

const app = createAccountSetupApp();
Tags.of(app).add(RESOURCE_SCOPE_TAG_KEY, ACCOUNT_RESOURCE_SCOPE_TAG_VALUE);

const foundationOnly = process.env.ACCOUNT_FOUNDATION_ONLY === "1";
const accountEnv = foundationOnly ? resolveAccountFoundationEnv() : resolveAccountSetupEnv();

new AccountSetupStack(app, "AccountSetupStack", {
  env: {
    account: accountEnv.AWS_ACCOUNT_ID,
    region: GLOBAL_SERVICES_REGION,
  },
});

const accountFoundationStack = new AccountFoundationStack(app, "AccountFoundationStack", {
  env: {
    account: accountEnv.AWS_ACCOUNT_ID,
    region: OPS_AGENT_SPACE_REGION,
  },
});

if (!foundationOnly) {
  const opsAgentAccountSetupStack = new OpsAgentAccountSetupStack(
    app,
    "OpsAgentAccountSetupStack",
    {
      env: {
        account: accountEnv.AWS_ACCOUNT_ID,
        region: OPS_AGENT_SPACE_REGION,
      },
      monitoringAccountId: resolveAccountSetupEnv().OPS_AGENT_MONITORING_ACCOUNT_ID,
    },
  );
  opsAgentAccountSetupStack.addStackDependency(accountFoundationStack);

  const accountMonitoringStack = new AccountMonitoringStack(app, "AccountMonitoringStack", {
    env: {
      account: accountEnv.AWS_ACCOUNT_ID,
      region: OPS_AGENT_SPACE_REGION,
    },
    costAlertEmail: resolveAccountSetupEnv().COST_ALERT_EMAIL,
  });
  accountMonitoringStack.addStackDependency(accountFoundationStack);
}

Aspects.of(app).add(new AwsSolutionsChecks({ verbose: true }));
Aspects.of(app).add(new ServerlessChecks({ verbose: true }));

function loadRepoEnv(path: string): void {
  let contents: string;
  try {
    contents = readFileSync(path, "utf8");
  } catch {
    return;
  }

  for (const line of contents.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const separator = trimmed.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}
