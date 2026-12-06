import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import { AccountSetupStack } from "./account-setup-stack.ts";

const MONITORING_ACCOUNT_ID = "111111111111";
const AGENT_SPACE_ID = "11111111-1111-1111-1111-111111111111";

describe("AccountSetupStack", () => {
  it("creates DevOpsAgentRole-SecondaryAccount once on the account setup stack", () => {
    const app = new App();
    const stack = new AccountSetupStack(app, "AccountSetupStack", {
      env: { region: "us-east-1" },
      monitoringAccountId: MONITORING_ACCOUNT_ID,
      agentSpaceId: AGENT_SPACE_ID,
    });

    const template = Template.fromStack(stack);
    const roles = template.findResources("AWS::IAM::Role", {
      Properties: { RoleName: "DevOpsAgentRole-SecondaryAccount" },
    });

    expect(Object.keys(roles)).toHaveLength(1);
    expect(JSON.stringify(roles)).toContain(
      "arn:aws:aidevops:us-east-2:111111111111:agentspace/11111111-1111-1111-1111-111111111111",
    );
    expect(JSON.stringify(roles)).not.toContain("agentspace/*");
    template.hasOutput("DevOpsAgentSecondaryAccountRoleArn", {});
  });
});
