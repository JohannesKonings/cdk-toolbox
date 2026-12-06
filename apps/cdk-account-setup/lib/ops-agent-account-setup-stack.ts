import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import { Construct } from "constructs";
import { OpsAgentSecondaryAccountRole } from "./constructs/OpsAgentSecondaryAccountRole.ts";

export type OpsAgentAccountSetupStackProps = StackProps & {
  monitoringAccountId: string;
};

/**
 * Ops Agent secondary account role. This stack is in the `envs` secret region
 * (`us-east-2`). Secrets Manager dynamic references only resolve there.
 * `WORKLOAD_REGION` stays `us-east-1` for application stacks.
 */
export class OpsAgentAccountSetupStack extends Stack {
  constructor(scope: Construct, id: string, props: OpsAgentAccountSetupStackProps) {
    super(scope, id, props);

    const role = new OpsAgentSecondaryAccountRole(this, "OpsAgentSecondaryAccountRole", {
      monitoringAccountId: props.monitoringAccountId,
    });

    new CfnOutput(this, "OpsAgentSecondaryAccountRoleArn", {
      value: role.role.roleArn,
      description: "Role the monitoring account's Ops Agent spaces assume in this account.",
    });
  }
}
