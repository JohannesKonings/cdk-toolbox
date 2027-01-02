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

**Account monitoring stack**:
The stack `AccountMonitoringStack` in `us-east-2`. It owns cost anomaly detection, the monthly cost budget, the Lambda concurrency alarm, and Grok Bot alarm forwarding.

**Cost alert topic**:
The SNS topic `AccountCostAlerts`. Budget notifications publish here, and the topic emails `COST_ALERT_EMAIL`.

**Grok Bot alarm forwarding**:
The EventBridge rule in `us-east-2` that posts CloudWatch ALARM events to the ops assistant webhook.
_Avoid_: Alarm webhook, notification lambda

**GitHub Actions deploy role**:
The IAM role `GitHubActionsCdkDeployRole`. GitHub Actions from `JohannesKonings/cdk-toolbox` assumes it with OIDC and uses it to assume the CDK bootstrap roles in `us-east-1` and `us-east-2`, and to read the `envs` secret.
