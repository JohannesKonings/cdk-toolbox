import { describe, expect, it } from "vite-plus/test";

import {
  opsAgentSourceArnReference,
  resolveAccountFoundationEnv,
  resolveAccountSetupEnv,
} from "./app-config.ts";

const MONITORING_ACCOUNT_ID = "111111111111";
const SOURCE_ARN =
  "arn:aws:aidevops:us-east-2:{{resolve:secretsmanager:envs:SecretString:OPS_AGENT_MONITORING_ACCOUNT_ID::}}:agentspace/*";

describe("resolveAccountSetupEnv", () => {
  it("resolves AWS_ACCOUNT_ID from CDK_DEFAULT_ACCOUNT fallback", () => {
    const env = resolveAccountSetupEnv({
      CDK_DEFAULT_ACCOUNT: MONITORING_ACCOUNT_ID,
      OPS_AGENT_MONITORING_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
    });

    expect(env.AWS_ACCOUNT_ID).toBe(MONITORING_ACCOUNT_ID);
    expect(env.OPS_AGENT_MONITORING_ACCOUNT_ID).toBe(MONITORING_ACCOUNT_ID);
  });

  it("trusts every agent space in the monitoring account", () => {
    expect(opsAgentSourceArnReference()).toBe(SOURCE_ARN);
  });

  it("fails when the monitoring account id is missing", () => {
    expect(() =>
      resolveAccountSetupEnv({
        AWS_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
      }),
    ).toThrow("Missing required environment variable: OPS_AGENT_MONITORING_ACCOUNT_ID");
  });

  it("fails when the monitoring account id is not 12 digits", () => {
    expect(() =>
      resolveAccountSetupEnv({
        AWS_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
        OPS_AGENT_MONITORING_ACCOUNT_ID: "11111111111",
      }),
    ).toThrow("OPS_AGENT_MONITORING_ACCOUNT_ID must be a 12-digit AWS account ID");
  });
});

describe("resolveAccountFoundationEnv", () => {
  it("does not require the Ops Agent key", () => {
    const env = resolveAccountFoundationEnv({
      CDK_DEFAULT_ACCOUNT: MONITORING_ACCOUNT_ID,
    });

    expect(env.AWS_ACCOUNT_ID).toBe(MONITORING_ACCOUNT_ID);
  });
});
