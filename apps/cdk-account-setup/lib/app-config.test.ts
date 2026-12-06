import { describe, expect, it } from "vite-plus/test";

import { devopsAgentSpaceArn, resolveAccountSetupEnv } from "./app-config.ts";

const MONITORING_ACCOUNT_ID = "111111111111";
const AGENT_SPACE_ID = "11111111-1111-1111-1111-111111111111";
const AGENT_SPACE_ARN =
  "arn:aws:aidevops:us-east-2:111111111111:agentspace/11111111-1111-1111-1111-111111111111";

describe("resolveAccountSetupEnv", () => {
  it("resolves AWS_ACCOUNT_ID from CDK_DEFAULT_ACCOUNT fallback", () => {
    const env = resolveAccountSetupEnv({
      CDK_DEFAULT_ACCOUNT: MONITORING_ACCOUNT_ID,
      DEVOPS_AGENT_MONITORING_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
      DEVOPS_AGENT_SPACE_ID: AGENT_SPACE_ID,
    });

    expect(env.AWS_ACCOUNT_ID).toBe(MONITORING_ACCOUNT_ID);
    expect(env.DEVOPS_AGENT_MONITORING_ACCOUNT_ID).toBe(MONITORING_ACCOUNT_ID);
    expect(env.DEVOPS_AGENT_SPACE_ID).toBe(AGENT_SPACE_ID);
  });

  it("composes the agent space ARN in us-east-2", () => {
    expect(devopsAgentSpaceArn(MONITORING_ACCOUNT_ID, AGENT_SPACE_ID)).toBe(AGENT_SPACE_ARN);
  });

  it("fails when the monitoring account id is missing", () => {
    expect(() =>
      resolveAccountSetupEnv({
        AWS_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
        DEVOPS_AGENT_SPACE_ID: AGENT_SPACE_ID,
      }),
    ).toThrow("Missing required environment variable: DEVOPS_AGENT_MONITORING_ACCOUNT_ID");
  });

  it("fails when the monitoring account id is not 12 digits", () => {
    expect(() =>
      resolveAccountSetupEnv({
        AWS_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
        DEVOPS_AGENT_MONITORING_ACCOUNT_ID: "11111111111",
        DEVOPS_AGENT_SPACE_ID: AGENT_SPACE_ID,
      }),
    ).toThrow("DEVOPS_AGENT_MONITORING_ACCOUNT_ID must be a 12-digit AWS account ID");
  });

  it("fails when the agent space id is missing", () => {
    expect(() =>
      resolveAccountSetupEnv({
        AWS_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
        DEVOPS_AGENT_MONITORING_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
      }),
    ).toThrow("Missing required environment variable: DEVOPS_AGENT_SPACE_ID");
  });

  it.each(["*", "agentspace/*", "us-east-2:111111111111", "space/id"])(
    "rejects agent space id %s",
    (agentSpaceId) => {
      expect(() =>
        resolveAccountSetupEnv({
          AWS_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
          DEVOPS_AGENT_MONITORING_ACCOUNT_ID: MONITORING_ACCOUNT_ID,
          DEVOPS_AGENT_SPACE_ID: agentSpaceId,
        }),
      ).toThrow("DEVOPS_AGENT_SPACE_ID must be a UUID");
    },
  );
});
