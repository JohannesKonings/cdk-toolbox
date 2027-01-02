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

`AccountMonitoringStack` (`us-east-2`) creates account-level cost and runaway-loop detection:

- Cost Anomaly Detection monitor per AWS service, plus a daily email subscription for anomalies with total impact of at least $1
- A $25 monthly cost budget that notifies at 80% of actual spend and 100% of forecasted spend
- SNS topic `AccountCostAlerts` with an email subscription for those budget notifications
- CloudWatch alarm `AccountLambdaConcurrentExecutions` on account-wide Lambda `ConcurrentExecutions`
- EventBridge rule `GrokBotAlarmStateChange` that POSTs CloudWatch `ALARM` events to the Grok Bot ops webhook

CloudFormation resource schemas for `AWS::Budgets::Budget`, `AWS::CE::AnomalyMonitor`, and `AWS::CE::AnomalySubscription` are published in both `us-east-1` and `us-east-2`. This stack uses `us-east-2` so the Lambda alarm, the forwarding rule, and the `envs` secret share one region. Cost Anomaly Detection CloudFormation support is available in commercial regions. Budgets API endpoints are regional (`us-east-1`, `us-west-2`, `ca-central-1`); CloudFormation still accepts the budget resource in `us-east-2`.

This repository deploys no Lambda functions, DynamoDB tables, Kinesis streams, or SQS queues. Stream-triggered Lambda invocation alarms and DynamoDB write-capacity alarms are omitted.

Varlock loads `OPS_AGENT_MONITORING_ACCOUNT_ID` and `COST_ALERT_EMAIL` from `envs` at synth (`.env.schema`). Synth fails when a required key is missing. CloudFormation resolves the Ops Agent account id, the webhook URL, and the webhook token at deploy. The webhook values are not loaded by Varlock and are not written into the repository.

## Cost and alarm thresholds

| Signal                        | Threshold                        | Why                                                                                                                                                      |
| ----------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cost anomaly                  | total impact ≥ $1, daily email   | Approved account-level value. AWS daily subscriptions accept email only.                                                                                 |
| Monthly budget                | $25; 80% actual; 100% forecasted | Approved account-level values.                                                                                                                           |
| Lambda `ConcurrentExecutions` | Maximum > 100 over 5 minutes     | 10% of the default 1,000 regional concurrency quota. A runaway loop shows up well before throttling. AWS's 90% quota alarm is for approaching the limit. |

The concurrency alarm has no `FunctionName` dimension, so it watches the regional account total. Missing data is `notBreaching`, because an idle account does not emit the metric.

## Alert delivery

```text
CloudWatch alarm in us-east-2 enters ALARM
  EventBridge rule GrokBotAlarmStateChange
    retry up to 185 times within 24 hours
    then GrokBotAlarmForwardingDlq
  API destination POST, 1 request/second
    body = the native EventBridge CloudWatch Alarm State Change event
    Authorization: Bearer <token>
```

Budget notifications publish to `AccountCostAlerts`. SNS emails `COST_ALERT_EMAIL` after the subscription is confirmed. Daily anomaly alerts go to the same address from Cost Anomaly Detection. Those two paths are not forwarded to the webhook: daily anomaly subscriptions cannot use SNS, and budget or anomaly payloads are not the native CloudWatch Alarm State Change JSON the ops bot expects. Adding a Lambda adapter would also need the webhook secret at runtime. The ops bot still receives the Lambda concurrency alarm through EventBridge.

## First deploy

CDK bootstrap must already exist in `us-east-1` and `us-east-2`. The GitHub workflow assumes `GitHubActionsCdkDeployRole`, so the first foundation deploy is local. `ACCOUNT_FOUNDATION_ONLY=1` skips the role stack and the monitoring stack, which cannot synth until the required keys exist.

```bash
CDK_DEFAULT_ACCOUNT=<this-account-id> ACCOUNT_FOUNDATION_ONLY=1 vp -C apps/cdk-account-setup exec cdk deploy AccountFoundationStack AccountSetupStack
```

In Secrets Manager, region `us-east-2`, secret `envs`, add these keys to the JSON object. Leave the generated `initial` key in place. Do not commit the values.

| Key                               | Value                                               |
| --------------------------------- | --------------------------------------------------- |
| `OPS_AGENT_MONITORING_ACCOUNT_ID` | 12-digit monitoring account ID                      |
| `COST_ALERT_EMAIL`                | Email address for budget and daily anomaly alerts   |
| `GROK_BOT_ALARM_WEBHOOK_URL`      | HTTPS webhook URL of the Grok Bot ops listener      |
| `GROK_BOT_ALARM_WEBHOOK_TOKEN`    | Bearer token the webhook expects in `Authorization` |

Then deploy the remaining stacks. Varlock reads the secret:

```bash
vp -C apps/cdk-account-setup exec -- varlock run -- cdk deploy --all
```

Confirm the SNS email subscription from the message AWS sends to `COST_ALERT_EMAIL`. Until that confirmation, budget emails are not delivered.

After merge, the Account Setup workflow runs that varlock deploy on push to `main`. `workflow_dispatch` runs it from any branch. Set `AWS_ROLE_TO_ASSUME` to the `GitHubActionsDeployRoleArn` output before that workflow can assume the deploy role.

```bash
vp -C apps/cdk-account-setup exec -- varlock run -- cdk synth
vp -C apps/cdk-account-setup exec -- varlock run -- cdk deploy --all
```

## Ongoing cost

- CloudWatch alarm: about $0.10 per alarm per month. This stack creates one alarm.
- AWS Budgets: free for budgets without actions. This budget has notifications only.
- Cost Anomaly Detection: free.
- SNS email, EventBridge API destination, and the dead-letter queue: usage-priced and near zero at this volume.
