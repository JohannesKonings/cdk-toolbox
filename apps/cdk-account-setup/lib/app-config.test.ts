import { describe, expect, it } from "vite-plus/test";

import { resolveAccountSetupEnv } from "./app-config.ts";

const OPS_ACCOUNT_ID = "111111111111";
const AGENT_SPACE_ARN = "arn:aws:aidevops:us-east-1:111111111111:agentspace/example";

describe("resolveAccountSetupEnv", () => {
  it("resolves AWS_ACCOUNT_ID from CDK_DEFAULT_ACCOUNT fallback", () => {
    const env = resolveAccountSetupEnv({
      CDK_DEFAULT_ACCOUNT: OPS_ACCOUNT_ID,
      DEVOPS_AGENT_OPS_ACCOUNT_ID: OPS_ACCOUNT_ID,
      DEVOPS_AGENT_SPACE_ARN: AGENT_SPACE_ARN,
    });

    expect(env.AWS_ACCOUNT_ID).toBe(OPS_ACCOUNT_ID);
    expect(env.DEVOPS_AGENT_OPS_ACCOUNT_ID).toBe(OPS_ACCOUNT_ID);
    expect(env.DEVOPS_AGENT_SPACE_ARN).toBe(AGENT_SPACE_ARN);
  });

  it("fails when the ops account id is missing", () => {
    expect(() =>
      resolveAccountSetupEnv({
        AWS_ACCOUNT_ID: OPS_ACCOUNT_ID,
        DEVOPS_AGENT_SPACE_ARN: AGENT_SPACE_ARN,
      }),
    ).toThrow("Missing required environment variable: DEVOPS_AGENT_OPS_ACCOUNT_ID");
  });

  it("fails when the agent space ARN is missing", () => {
    expect(() =>
      resolveAccountSetupEnv({
        AWS_ACCOUNT_ID: OPS_ACCOUNT_ID,
        DEVOPS_AGENT_OPS_ACCOUNT_ID: OPS_ACCOUNT_ID,
      }),
    ).toThrow("Missing required environment variable: DEVOPS_AGENT_SPACE_ARN");
  });

  it("rejects an agentspace wildcard", () => {
    expect(() =>
      resolveAccountSetupEnv({
        AWS_ACCOUNT_ID: OPS_ACCOUNT_ID,
        DEVOPS_AGENT_OPS_ACCOUNT_ID: OPS_ACCOUNT_ID,
        DEVOPS_AGENT_SPACE_ARN: "arn:aws:aidevops:us-east-1:111111111111:agentspace/*",
      }),
    ).toThrow("DEVOPS_AGENT_SPACE_ARN must be an exact agent space ARN");
  });
});
