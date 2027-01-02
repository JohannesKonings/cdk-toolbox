import { Aws } from "aws-cdk-lib";
import {
  OidcProviderNative,
  PolicyStatement,
  Role,
  WebIdentityPrincipal,
  type IOidcProvider,
} from "aws-cdk-lib/aws-iam";
import { NagSuppressions } from "cdk-nag";
import { Construct } from "constructs";
import { ACCOUNT_KEY_ALIAS } from "../../../../lib/account-key.ts";
import { GLOBAL_SERVICES_REGION, WORKLOAD_REGION } from "../../../../lib/workload-region.ts";
import { OPS_AGENT_SPACE_REGION, type GitHubActionsOidcConfig } from "../app-config.ts";
import { ENVS_SECRET_NAME } from "./EnvsSecret.ts";

const BOOTSTRAP_QUALIFIER = "hnb659fds";
const BOOTSTRAP_ROLE_NAMES = [
  "deploy-role",
  "file-publishing-role",
  "image-publishing-role",
  "lookup-role",
  "cfn-exec-role",
] as const;

const BOOTSTRAP_REGIONS = [
  ...new Set([GLOBAL_SERVICES_REGION, WORKLOAD_REGION, OPS_AGENT_SPACE_REGION]),
];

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

    const envsSecretArn = `arn:${Aws.PARTITION}:secretsmanager:${OPS_AGENT_SPACE_REGION}:${Aws.ACCOUNT_ID}:secret:${ENVS_SECRET_NAME}-*`;
    const accountKeyArn = `arn:${Aws.PARTITION}:kms:${OPS_AGENT_SPACE_REGION}:${Aws.ACCOUNT_ID}:key/*`;
    this.deployRole.addToPolicy(
      new PolicyStatement({
        actions: ["secretsmanager:GetSecretValue"],
        resources: [envsSecretArn],
      }),
    );
    this.deployRole.addToPolicy(
      new PolicyStatement({
        actions: ["kms:Decrypt", "kms:DescribeKey"],
        resources: [accountKeyArn],
        conditions: {
          "ForAnyValue:StringEquals": {
            "kms:ResourceAliases": ACCOUNT_KEY_ALIAS,
          },
        },
      }),
    );
    this.deployRole.addToPolicy(
      new PolicyStatement({
        actions: ["kms:ListAliases"],
        resources: ["*"],
      }),
    );

    NagSuppressions.addResourceSuppressions(
      this.deployRole,
      [
        {
          id: "AwsSolutions-IAM5",
          reason:
            "kms:ListAliases does not support a resource ARN. The deploy role lists aliases to resolve alias/account.",
          appliesTo: ["Resource::*"],
        },
        {
          id: "AwsSolutions-IAM5",
          reason:
            "Varlock reads the envs secret while synthesizing. Secrets Manager appends a random suffix to the secret ARN.",
          appliesTo: [
            `Resource::arn:<AWS::Partition>:secretsmanager:${OPS_AGENT_SPACE_REGION}:<AWS::AccountId>:secret:${ENVS_SECRET_NAME}-*`,
          ],
        },
        {
          id: "AwsSolutions-IAM5",
          reason:
            "The account key id is created with the envs secret. Decrypt is limited to alias/account by kms:ResourceAliases.",
          appliesTo: [
            `Resource::arn:<AWS::Partition>:kms:${OPS_AGENT_SPACE_REGION}:<AWS::AccountId>:key/*`,
          ],
        },
      ],
      true,
    );
  }
}
