import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import { AccountSetupStack } from "./account-setup-stack.ts";

const OPS_ACCOUNT_ID = "111111111111";
const AGENT_SPACE_ARN = "arn:aws:aidevops:us-east-1:111111111111:agentspace/example";

describe("AccountSetupStack", () => {
  it("creates DevOpsAgentRole-SecondaryAccount once on the account setup stack", () => {
    const stack = new AccountSetupStack(new App(), "AccountSetupStack", {
      opsAccountId: OPS_ACCOUNT_ID,
      agentSpaceArn: AGENT_SPACE_ARN,
    });

    const template = Template.fromStack(stack);
    const roles = template.findResources("AWS::IAM::Role", {
      Properties: { RoleName: "DevOpsAgentRole-SecondaryAccount" },
    });

    expect(Object.keys(roles)).toHaveLength(1);
    template.hasOutput("DevOpsAgentSecondaryAccountRoleArn", {});
  });
});
