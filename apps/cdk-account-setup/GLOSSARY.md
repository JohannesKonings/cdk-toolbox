# cdk-account-setup

**Account setup stack**:
The permanent stack `AccountSetupStack` in `us-east-1`. It owns the GitHub Actions OIDC provider, the GitHub Actions deploy role, and the DevOps Agent secondary account role.

**DevOps Agent secondary account role**:
The IAM role `DevOpsAgentRole-SecondaryAccount`. The monitoring-account DevOps Agent space assumes it.
_Avoid_: assumable role, monitor role

**GitHub Actions deploy role**:
The IAM role `GitHubActionsCdkDeployRole`. GitHub Actions from `JohannesKonings/cdk-toolbox` assumes it with OIDC and uses it to assume the CDK bootstrap roles in `us-east-1`.
