# cdk-account-setup

**Account setup stack**:
The permanent stack `AccountSetupStack` in `us-east-1`. It owns the GitHub Actions OIDC provider and the GitHub Actions deploy role.

**Account foundation stack**:
The stack `AccountFoundationStack` in `us-east-2`. It owns the account KMS key `alias/account` and the `envs` secret.

**envs secret**:
The Secrets Manager secret `envs` in `us-east-2`. A JSON object of account values. Varlock reads it at synth. CloudFormation dynamic references read it at deploy.

**Ops Agent secondary account role**:
The IAM role `DevOpsAgentRole-SecondaryAccount` on `OpsAgentAccountSetupStack` in `us-east-2`. Every Ops Agent space in the monitoring account can assume it.
_Avoid_: DevOps Agent role

**GitHub Actions deploy role**:
The IAM role `GitHubActionsCdkDeployRole`. GitHub Actions from `JohannesKonings/cdk-toolbox` assumes it with OIDC and uses it to assume the CDK bootstrap roles in `us-east-1` and `us-east-2`, and to read the `envs` secret.
