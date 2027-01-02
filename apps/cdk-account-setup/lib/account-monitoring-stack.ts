import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import { Construct } from "constructs";
import { CostAlertTopic } from "./constructs/CostAlertTopic.ts";
import { CostAnomalyDetection } from "./constructs/CostAnomalyDetection.ts";
import { GrokBotAlarmForwarding } from "./constructs/GrokBotAlarmForwarding.ts";
import { LambdaConcurrencyAlarm } from "./constructs/LambdaConcurrencyAlarm.ts";
import { MonthlyCostBudget } from "./constructs/MonthlyCostBudget.ts";

export type AccountMonitoringStackProps = StackProps & {
  readonly costAlertEmail: string;
};

/**
 * Account-level cost and runaway-loop detection in `us-east-2`.
 * Cost Explorer and Budgets CloudFormation resources are available there.
 * The Lambda concurrency alarm and the Grok Bot webhook rule share that region
 * so alarm state changes stay on the same event bus as the forwarding rule.
 * Secrets Manager dynamic references for the webhook also resolve in `us-east-2`.
 */
export class AccountMonitoringStack extends Stack {
  constructor(scope: Construct, id: string, props: AccountMonitoringStackProps) {
    super(scope, id, props);

    const costAlertTopic = new CostAlertTopic(this, "CostAlertTopic", {
      email: props.costAlertEmail,
    });

    new CostAnomalyDetection(this, "CostAnomalyDetection", {
      email: props.costAlertEmail,
    });

    new MonthlyCostBudget(this, "MonthlyCostBudget", {
      alertTopic: costAlertTopic.topic,
    });

    const lambdaConcurrencyAlarm = new LambdaConcurrencyAlarm(this, "LambdaConcurrencyAlarm");

    const forwarding = new GrokBotAlarmForwarding(this, "GrokBotAlarmForwarding");

    new CfnOutput(this, "CostAlertTopicArn", {
      value: costAlertTopic.topic.topicArn,
      description: "SNS topic for monthly budget notifications.",
    });

    new CfnOutput(this, "LambdaConcurrencyAlarmArn", {
      value: lambdaConcurrencyAlarm.alarm.alarmArn,
      description: "Account-wide Lambda ConcurrentExecutions alarm.",
    });

    new CfnOutput(this, "GrokBotAlarmRuleArn", {
      value: forwarding.rule.ruleArn,
      description: "EventBridge rule that forwards CloudWatch ALARM events.",
    });

    new CfnOutput(this, "GrokBotAlarmDlqArn", {
      value: forwarding.deadLetterQueue.queueArn,
      description: "Dead-letter queue for failed Grok Bot alarm webhook posts.",
    });
  }
}
