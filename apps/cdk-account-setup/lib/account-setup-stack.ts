import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import { githubActionsOidcConfig } from "./app-config.ts";
import { DevOpsAgentSecondaryAccountRole } from "./constructs/DevOpsAgentSecondaryAccountRole.ts";
import { GitHubActionsOidcSetup } from "./constructs/GitHubActionsOidcSetup.ts";

export type AccountSetupStackProps = cdk.StackProps & {
  monitoringAccountId: string;
  agentSpaceId: string;
};

export class AccountSetupStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: AccountSetupStackProps) {
    super(scope, id, props);

    const gitHubActionsOidcSetup = new GitHubActionsOidcSetup(this, "GitHubActionsOidcSetup", {
      config: githubActionsOidcConfig,
    });

    const devopsAgentSecondaryAccountRole = new DevOpsAgentSecondaryAccountRole(
      this,
      "DevOpsAgentSecondaryAccountRole",
      {
        monitoringAccountId: props.monitoringAccountId,
        agentSpaceId: props.agentSpaceId,
      },
    );

    new cdk.CfnOutput(this, "DevOpsAgentSecondaryAccountRoleArn", {
      value: devopsAgentSecondaryAccountRole.role.roleArn,
      description: "Role the monitoring-account DevOps Agent space assumes in this account.",
    });

    new cdk.CfnOutput(this, "GitHubActionsDeployRoleArn", {
      value: gitHubActionsOidcSetup.deployRole.roleArn,
      description: "Assume this role from GitHub Actions via OIDC.",
    });

    new cdk.CfnOutput(this, "GitHubActionsOidcProviderArn", {
      value: gitHubActionsOidcSetup.oidcProvider.openIdConnectProviderArn,
      description: "GitHub Actions OIDC provider ARN.",
    });
  }
}
