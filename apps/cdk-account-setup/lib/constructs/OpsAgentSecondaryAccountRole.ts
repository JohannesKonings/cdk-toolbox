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
import { opsAgentMonitoringAccountReference, opsAgentSourceArnReference } from "../app-config.ts";

const ROLE_NAME = "DevOpsAgentRole-SecondaryAccount";
const SERVICE_PRINCIPAL = "aidevops.amazonaws.com";
const ACCESS_POLICY_NAME = "AIDevOpsAgentAccessPolicy";
const CREATE_SERVICE_LINKED_ROLE_POLICY_NAME = "AllowCreateServiceLinkedRoles";
const RESOURCE_EXPLORER_SERVICE_LINKED_ROLE =
  "role/aws-service-role/resource-explorer-2.amazonaws.com/AWSServiceRoleForResourceExplorer";

export type OpsAgentSecondaryAccountRoleProps = {
  /** Checked at synth. Not written into the template. */
  monitoringAccountId: string;
};

/**
 * Role the monitoring account's Ops Agent spaces assume in this source account.
 * Trust conditions are Secrets Manager dynamic references. Synth still requires
 * the monitoring account id so a missing value fails before deploy.
 */
export class OpsAgentSecondaryAccountRole extends Construct {
  public readonly role: Role;

  constructor(scope: Construct, id: string, props: OpsAgentSecondaryAccountRoleProps) {
    super(scope, id);

    if (!/^\d{12}$/.test(props.monitoringAccountId)) {
      throw new Error("OPS_AGENT_MONITORING_ACCOUNT_ID must be a 12-digit AWS account ID");
    }

    this.role = new Role(this, "Role", {
      roleName: ROLE_NAME,
      assumedBy: new ServicePrincipal(SERVICE_PRINCIPAL, {
        conditions: {
          StringEquals: {
            "aws:SourceAccount": opsAgentMonitoringAccountReference(),
          },
          ArnLike: {
            "aws:SourceArn": opsAgentSourceArnReference(),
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
          "Ops Agent requires the AWS-managed AIDevOpsAgentAccessPolicy so investigation permissions stay current as AWS adds resource types.",
        appliesTo: [`Policy::arn:<AWS::Partition>:iam::aws:policy/${ACCESS_POLICY_NAME}`],
      },
    ]);
  }
}
