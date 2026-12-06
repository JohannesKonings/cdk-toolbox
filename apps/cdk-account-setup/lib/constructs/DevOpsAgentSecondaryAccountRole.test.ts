import { Stack } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import { DevOpsAgentSecondaryAccountRole } from "./DevOpsAgentSecondaryAccountRole.ts";

const OPS_ACCOUNT_ID = "111111111111";
const AGENT_SPACE_ARN = "arn:aws:aidevops:us-east-1:111111111111:agentspace/example";

describe("DevOpsAgentSecondaryAccountRole", () => {
  it("lets the ops-account agent space assume DevOpsAgentRole-SecondaryAccount", () => {
    const stack = new Stack();
    new DevOpsAgentSecondaryAccountRole(stack, "DevOpsAgentSecondaryAccountRole", {
      opsAccountId: OPS_ACCOUNT_ID,
      agentSpaceArn: AGENT_SPACE_ARN,
    });

    const template = Template.fromStack(stack);
    const role = template.findResources("AWS::IAM::Role");
    const roleResource = Object.values(role)[0]?.Properties as {
      RoleName?: string;
      AssumeRolePolicyDocument?: {
        Statement?: Array<{
          Effect?: string;
          Action?: string | string[];
          Principal?: { Service?: string };
          Condition?: {
            StringEquals?: { "aws:SourceAccount"?: string };
            ArnLike?: { "aws:SourceArn"?: string };
          };
        }>;
      };
      ManagedPolicyArns?: unknown[];
      Policies?: Array<{
        PolicyName?: string;
        PolicyDocument?: {
          Statement?: Array<{
            Effect?: string;
            Action?: string | string[];
            Resource?: unknown;
          }>;
        };
      }>;
    };

    expect(roleResource.RoleName).toBe("DevOpsAgentRole-SecondaryAccount");

    const trust = roleResource.AssumeRolePolicyDocument?.Statement?.[0];
    expect(trust).toMatchObject({
      Effect: "Allow",
      Action: "sts:AssumeRole",
      Principal: { Service: "aidevops.amazonaws.com" },
      Condition: {
        StringEquals: { "aws:SourceAccount": OPS_ACCOUNT_ID },
        ArnLike: { "aws:SourceArn": AGENT_SPACE_ARN },
      },
    });

    expect(JSON.stringify(roleResource.ManagedPolicyArns)).toContain(
      ":iam::aws:policy/AIDevOpsAgentAccessPolicy",
    );

    const createServiceLinkedRole = roleResource.Policies?.find(
      (policy) => policy.PolicyName === "AllowCreateServiceLinkedRoles",
    );
    expect(createServiceLinkedRole?.PolicyDocument?.Statement?.[0]).toMatchObject({
      Effect: "Allow",
      Action: "iam:CreateServiceLinkedRole",
    });
    expect(createServiceLinkedRole?.PolicyDocument?.Statement?.[0]?.Resource).toEqual({
      "Fn::Join": [
        "",
        [
          "arn:",
          { Ref: "AWS::Partition" },
          ":iam::",
          { Ref: "AWS::AccountId" },
          ":role/aws-service-role/resource-explorer-2.amazonaws.com/AWSServiceRoleForResourceExplorer",
        ],
      ],
    });

    const resourcesJson = JSON.stringify(template.toJSON().Resources);
    expect(resourcesJson).not.toContain("agentspace/*");
  });
});
