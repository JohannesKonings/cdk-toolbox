import { Duration } from "aws-cdk-lib";
import { Alarm, ComparisonOperator, Metric, TreatMissingData } from "aws-cdk-lib/aws-cloudwatch";
import { Construct } from "constructs";

export const LAMBDA_CONCURRENCY_ALARM_NAME = "AccountLambdaConcurrentExecutions";
/** Default regional Lambda concurrent-executions quota for a new account. */
export const DEFAULT_LAMBDA_CONCURRENCY_LIMIT = 1000;
/**
 * 10% of the default 1,000 regional concurrency quota.
 * High enough to ignore idle noise, low enough to catch a runaway loop
 * before the account is near throttling. AWS's 90% quota alarm is for
 * approaching the limit, not for detecting a loop.
 */
export const LAMBDA_CONCURRENCY_ALARM_THRESHOLD = 100;

/**
 * Account-wide Lambda ConcurrentExecutions alarm in this stack's region.
 * No FunctionName dimension, so the metric is the regional account total.
 */
export class LambdaConcurrencyAlarm extends Construct {
  public readonly alarm: Alarm;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    this.alarm = new Alarm(this, "Alarm", {
      alarmName: LAMBDA_CONCURRENCY_ALARM_NAME,
      alarmDescription: `Account-wide Lambda ConcurrentExecutions exceeded ${LAMBDA_CONCURRENCY_ALARM_THRESHOLD} (10% of the default ${DEFAULT_LAMBDA_CONCURRENCY_LIMIT} regional quota).`,
      metric: new Metric({
        namespace: "AWS/Lambda",
        metricName: "ConcurrentExecutions",
        statistic: "Maximum",
        period: Duration.minutes(5),
      }),
      threshold: LAMBDA_CONCURRENCY_ALARM_THRESHOLD,
      comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 1,
      datapointsToAlarm: 1,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    });
  }
}
