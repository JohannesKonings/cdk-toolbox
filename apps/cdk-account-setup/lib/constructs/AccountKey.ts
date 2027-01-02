import { Aws, RemovalPolicy } from "aws-cdk-lib";
import { ArnPrincipal, PolicyStatement, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Alias, Key } from "aws-cdk-lib/aws-kms";
import { Construct } from "constructs";
import { ACCOUNT_KEY_ALIAS } from "../../../../lib/account-key.ts";

export { ACCOUNT_KEY_ALIAS };

const BOOTSTRAP_QUALIFIER = "hnb659fds";

/** Customer managed key for the `envs` secret in this stack's region. */
export class AccountKey extends Construct {
  public readonly key: Key;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    this.key = new Key(this, "Key", {
      description: "Account key for the envs secret.",
      enableKeyRotation: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const bootstrapRoleArn = (roleName: "deploy-role" | "cfn-exec-role") =>
      `arn:${Aws.PARTITION}:iam::${Aws.ACCOUNT_ID}:role/cdk-${BOOTSTRAP_QUALIFIER}-${roleName}-${Aws.ACCOUNT_ID}-${Aws.REGION}`;

    this.key.addToResourcePolicy(
      new PolicyStatement({
        sid: "AllowBootstrapDescribeKey",
        principals: [
          new ArnPrincipal(bootstrapRoleArn("deploy-role")),
          new ArnPrincipal(bootstrapRoleArn("cfn-exec-role")),
          new ServicePrincipal("cloudformation.amazonaws.com"),
        ],
        actions: ["kms:DescribeKey"],
        resources: ["*"],
      }),
    );

    new Alias(this, "Alias", {
      aliasName: ACCOUNT_KEY_ALIAS,
      targetKey: this.key,
      removalPolicy: RemovalPolicy.RETAIN,
    });
  }
}
