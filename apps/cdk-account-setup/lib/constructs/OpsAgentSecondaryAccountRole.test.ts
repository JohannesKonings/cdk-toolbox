import { Stack } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import { OpsAgentSecondaryAccountRole } from "./OpsAgentSecondaryAccountRole.ts";

const MONITORING_ACCOUNT_ID = "111111111111";
const MONITORING_ACCOUNT_REFERENCE =
  "{{resolve:secretsmanager:envs:SecretString:OPS_AGENT_MONITORING_ACCOUNT_ID::}}";
const SOURCE_ARN = `arn:aws:aidevops:us-east-2:${MONITORING_ACCOUNT_REFERENCE}:agentspace/*`;

describe("OpsAgentSecondaryAccountRole", () => {
  it("lets every Ops Agent space in the monitoring account assume DevOpsAgentRole-SecondaryAccount", () => {
    const stack = new Stack(undefined, "Stack", { env: { region: "us-east-1" } });
    new OpsAgentSecondaryAccountRole(stack, "OpsAgentSecondaryAccountRole", {
      monitoringAccountId: MONITORING_ACCOUNT_ID,
    });

    const template = Template.fromStack(stack);
    const resourcesJson = JSON.stringify(template.toJSON().Resources);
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
        StringEquals: { "aws:SourceAccount": MONITORING_ACCOUNT_REFERENCE },
        ArnLike: { "aws:SourceArn": SOURCE_ARN },
      },
    });
    expect(resourcesJson).not.toContain(MONITORING_ACCOUNT_ID);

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
  });
});
