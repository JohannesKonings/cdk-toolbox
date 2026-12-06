# cdk-account-setup

Account-wide bootstrap CDK app.

`AccountSetupStack` (`us-east-1`) creates:

- A GitHub Actions OIDC provider for `https://token.actions.githubusercontent.com`
- The deploy role `GitHubActionsCdkDeployRole`, which only workflows from `JohannesKonings/cdk-toolbox` can assume

The deploy role can assume the CDK bootstrap roles in `us-east-1` and `us-east-2` (`cdk-hnb659fds-*-<account>-<region>`). It does not have administrator access. It can read the `envs` secret (`secretsmanager:GetSecretValue` on that secret only, plus `kms:Decrypt` on `alias/account`).

`AccountFoundationStack` (`us-east-2`) creates:

- The customer managed key `alias/account`
- The Secrets Manager secret `envs`, a JSON object edited in the console

`OpsAgentAccountSetupStack` (`us-east-2`) creates the Ops Agent secondary account role `DevOpsAgentRole-SecondaryAccount`. The role name stays `DevOpsAgentRole-SecondaryAccount`. It trusts `aidevops.amazonaws.com` when `aws:SourceAccount` is the monitoring account and `aws:SourceArn` matches every agent space in that account:

`arn:aws:aidevops:us-east-2:<monitoring-account-id>:agentspace/*`

`us-east-2` is the constant `OPS_AGENT_SPACE_REGION`. It is not `AccountSetupStack`'s region and not `WORKLOAD_REGION` (`us-east-1`). The role stack is in `us-east-2` because a Secrets Manager dynamic reference only resolves in the secret's region. This repository has no workload-region account stack in `us-east-2`, so the role has its own stack there. Application stacks stay in `us-east-1`.

The trust values are dynamic references to `OPS_AGENT_MONITORING_ACCOUNT_ID` in `envs`. The synthesized template does not contain the account id. The role attaches `AIDevOpsAgentAccessPolicy` and allows `iam:CreateServiceLinkedRole` on this account's Resource Explorer service-linked role.

Varlock loads `OPS_AGENT_MONITORING_ACCOUNT_ID` from `envs` at synth (`.env.schema`). Synth fails when the key is missing or is not 12 digits. CloudFormation resolves the same key again at deploy.

## First deploy

CDK bootstrap must already exist in `us-east-1` and `us-east-2`. The GitHub workflow assumes `GitHubActionsCdkDeployRole`, so the first foundation deploy is local. `ACCOUNT_FOUNDATION_ONLY=1` skips the role stack, which cannot synth until the key exists.

```bash
CDK_DEFAULT_ACCOUNT=<this-account-id> ACCOUNT_FOUNDATION_ONLY=1 vp -C apps/cdk-account-setup exec cdk deploy AccountFoundationStack AccountSetupStack
```

In Secrets Manager, region `us-east-2`, secret `envs`, add the key to the JSON object. Leave the generated `initial` key in place.

| Key                               | Value                          |
| --------------------------------- | ------------------------------ |
| `OPS_AGENT_MONITORING_ACCOUNT_ID` | 12-digit monitoring account ID |

Then deploy the role. Varlock reads the secret:

```bash
vp -C apps/cdk-account-setup exec -- varlock run -- cdk deploy --all
```

After merge, the Account Setup workflow runs that varlock deploy on push to `main`. `workflow_dispatch` runs it from any branch. Set `AWS_ROLE_TO_ASSUME` to the `GitHubActionsDeployRoleArn` output before that workflow can assume the deploy role.

```bash
vp -C apps/cdk-account-setup exec -- varlock run -- cdk synth
vp -C apps/cdk-account-setup exec -- varlock run -- cdk deploy --all
```
