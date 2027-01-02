import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import { OpsAgentAccountSetupStack } from "./ops-agent-account-setup-stack.ts";

describe("OpsAgentAccountSetupStack", () => {
  it("creates DevOpsAgentRole-SecondaryAccount in the envs secret region", () => {
    const stack = new OpsAgentAccountSetupStack(new App(), "OpsAgentAccountSetupStack", {
      env: { region: "us-east-1" },
      monitoringAccountId: "111111111111",
    });

    const template = Template.fromStack(stack);
    const roles = template.findResources("AWS::IAM::Role", {
      Properties: { RoleName: "DevOpsAgentRole-SecondaryAccount" },
    });

    expect(Object.keys(roles)).toHaveLength(1);
    expect(JSON.stringify(roles)).toContain(
      "arn:aws:aidevops:us-east-2:{{resolve:secretsmanager:envs:SecretString:OPS_AGENT_MONITORING_ACCOUNT_ID::}}:agentspace/*",
    );
    expect(JSON.stringify(roles)).not.toContain("111111111111");
    template.hasOutput("OpsAgentSecondaryAccountRoleArn", {});
  });
});
