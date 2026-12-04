# cdk-account-setup

Account-wide bootstrap CDK app.

`AccountSetupStack` (`us-east-1`) creates:

- A GitHub Actions OIDC provider for `https://token.actions.githubusercontent.com`
- The deploy role `GitHubActionsCdkDeployRole`, which only workflows from `JohannesKonings/cdk-toolbox` can assume

The role can assume the CDK bootstrap roles (`cdk-hnb659fds-*-<account>-us-east-1`). It does not have administrator access.

CDK bootstrap must already exist in the account and `us-east-1`. The first deploy of this stack is local, because the GitHub workflow assumes this role. After deploy, set the repository secret `AWS_ROLE_TO_ASSUME` to the `GitHubActionsDeployRoleArn` output.

```bash
vp -C apps/cdk-account-setup exec cdk synth
vp -C apps/cdk-account-setup exec cdk deploy --all
```
