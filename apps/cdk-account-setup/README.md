# cdk-account-setup

Account-wide bootstrap CDK app.

`AccountSetupStack` (`us-east-1`) creates:

- A GitHub Actions OIDC provider for `https://token.actions.githubusercontent.com`
- The deploy role `GitHubActionsCdkDeployRole`, which only workflows from `JohannesKonings/cdk-toolbox` can assume
- The DevOps Agent secondary account role `DevOpsAgentRole-SecondaryAccount`, which the ops-account agent space assumes

The deploy role can assume the CDK bootstrap roles (`cdk-hnb659fds-*-<account>-us-east-1`). It does not have administrator access.

`DevOpsAgentRole-SecondaryAccount` trusts `aidevops.amazonaws.com` only when `aws:SourceAccount` is the monitoring account and `aws:SourceArn` is that one agent space. It attaches the AWS managed policy `AIDevOpsAgentAccessPolicy` and allows `iam:CreateServiceLinkedRole` on this account's Resource Explorer service-linked role.

Synth and deploy read these environment variables. Synth fails when either is missing or malformed:

- `DEVOPS_AGENT_MONITORING_ACCOUNT_ID`: 12-digit monitoring account ID
- `DEVOPS_AGENT_SPACE_ID`: agent space UUID (`8-4-4-4-12` hexadecimal). `*`, `:`, and `/` are rejected.

The trust ARN is composed in code as `arn:aws:aidevops:us-east-2:<monitoring-account-id>:agentspace/<space-id>`. The agent space region is the constant `DEVOPS_AGENT_SPACE_REGION` (`us-east-2`). It is not this stack's region (`us-east-1`). The values are not stored in this repository. The Account Setup workflow injects GitHub Actions repository secrets with the same names.

CDK bootstrap must already exist in the account and `us-east-1`. The first deploy of this stack is local, because the GitHub workflow assumes this role. After deploy, set the repository secret `AWS_ROLE_TO_ASSUME` to the `GitHubActionsDeployRoleArn` output. Set `DEVOPS_AGENT_MONITORING_ACCOUNT_ID` and `DEVOPS_AGENT_SPACE_ID` before the next synth or deploy.

```bash
vp -C apps/cdk-account-setup exec cdk synth
vp -C apps/cdk-account-setup exec cdk deploy --all
```
