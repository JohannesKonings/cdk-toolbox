import { Aws } from "aws-cdk-lib";
import {
  OidcProviderNative,
  PolicyStatement,
  Role,
  WebIdentityPrincipal,
  type IOidcProvider,
} from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";
import { GLOBAL_SERVICES_REGION, WORKLOAD_REGION } from "../../../../lib/workload-region.ts";
import type { GitHubActionsOidcConfig } from "../app-config.ts";

const BOOTSTRAP_QUALIFIER = "hnb659fds";
const BOOTSTRAP_ROLE_NAMES = [
  "deploy-role",
  "file-publishing-role",
  "image-publishing-role",
  "lookup-role",
  "cfn-exec-role",
] as const;

const BOOTSTRAP_REGIONS = [...new Set([GLOBAL_SERVICES_REGION, WORKLOAD_REGION])];

function bootstrapRoleArn(roleName: (typeof BOOTSTRAP_ROLE_NAMES)[number], region: string) {
  return `arn:${Aws.PARTITION}:iam::${Aws.ACCOUNT_ID}:role/cdk-${BOOTSTRAP_QUALIFIER}-${roleName}-${Aws.ACCOUNT_ID}-${region}`;
}

type GitHubActionsOidcSetupProps = {
  config: GitHubActionsOidcConfig;
};

export class GitHubActionsOidcSetup extends Construct {
  public readonly oidcProvider: IOidcProvider;
  public readonly deployRole: Role;

  constructor(scope: Construct, id: string, props: GitHubActionsOidcSetupProps) {
    super(scope, id);

    this.oidcProvider = new OidcProviderNative(this, "Provider", {
      url: props.config.oidcUrl,
      clientIds: [props.config.oidcAudience],
    });

    this.deployRole = new Role(this, "DeployRole", {
      roleName: "GitHubActionsCdkDeployRole",
      description: `Allows GitHub Actions from ${props.config.allowedRepository} to deploy CDK stacks.`,
      assumedBy: new WebIdentityPrincipal(this.oidcProvider.openIdConnectProviderArn, {
        StringEquals: {
          "token.actions.githubusercontent.com:aud": props.config.oidcAudience,
        },
        StringLike: {
          "token.actions.githubusercontent.com:sub": props.config.allowedRepositorySub,
        },
      }),
    });

    this.deployRole.addToPolicy(
      new PolicyStatement({
        actions: ["sts:AssumeRole"],
        resources: BOOTSTRAP_ROLE_NAMES.flatMap((roleName) =>
          BOOTSTRAP_REGIONS.map((region) => bootstrapRoleArn(roleName, region)),
        ),
      }),
    );
  }
}
