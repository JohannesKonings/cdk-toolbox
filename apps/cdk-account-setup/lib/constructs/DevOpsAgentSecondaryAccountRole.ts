import { Aws } from "aws-cdk-lib";
import {
  ManagedPolicy,
  PolicyDocument,
  PolicyStatement,
  Role,
  ServicePrincipal,
} from "aws-cdk-lib/aws-iam";
import { NagSuppressions } from "cdk-nag";
import { Construct } from "constructs";
import { devopsAgentSpaceArn } from "../app-config.ts";

const ROLE_NAME = "DevOpsAgentRole-SecondaryAccount";
const SERVICE_PRINCIPAL = "aidevops.amazonaws.com";
const ACCESS_POLICY_NAME = "AIDevOpsAgentAccessPolicy";
const CREATE_SERVICE_LINKED_ROLE_POLICY_NAME = "AllowCreateServiceLinkedRoles";
const RESOURCE_EXPLORER_SERVICE_LINKED_ROLE =
  "role/aws-service-role/resource-explorer-2.amazonaws.com/AWSServiceRoleForResourceExplorer";

export type DevOpsAgentSecondaryAccountRoleProps = {
  monitoringAccountId: string;
  agentSpaceId: string;
};

export class DevOpsAgentSecondaryAccountRole extends Construct {
  public readonly role: Role;

  constructor(scope: Construct, id: string, props: DevOpsAgentSecondaryAccountRoleProps) {
    super(scope, id);

    this.role = new Role(this, "Role", {
      roleName: ROLE_NAME,
      assumedBy: new ServicePrincipal(SERVICE_PRINCIPAL, {
        conditions: {
          StringEquals: {
            "aws:SourceAccount": props.monitoringAccountId,
          },
          ArnLike: {
            "aws:SourceArn": devopsAgentSpaceArn(props.monitoringAccountId, props.agentSpaceId),
          },
        },
      }),
      managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName(ACCESS_POLICY_NAME)],
      inlinePolicies: {
        [CREATE_SERVICE_LINKED_ROLE_POLICY_NAME]: new PolicyDocument({
          statements: [
            new PolicyStatement({
              actions: ["iam:CreateServiceLinkedRole"],
              resources: [
                `arn:${Aws.PARTITION}:iam::${Aws.ACCOUNT_ID}:${RESOURCE_EXPLORER_SERVICE_LINKED_ROLE}`,
              ],
            }),
          ],
        }),
      },
    });

    NagSuppressions.addResourceSuppressions(this.role, [
      {
        id: "AwsSolutions-IAM4",
        reason:
          "AWS DevOps Agent requires the AWS-managed AIDevOpsAgentAccessPolicy so investigation permissions stay current as AWS adds resource types.",
        appliesTo: [`Policy::arn:<AWS::Partition>:iam::aws:policy/${ACCESS_POLICY_NAME}`],
      },
    ]);
  }
}
