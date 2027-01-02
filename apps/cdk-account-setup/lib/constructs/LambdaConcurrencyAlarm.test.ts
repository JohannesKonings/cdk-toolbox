import { Stack } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import {
  LAMBDA_CONCURRENCY_ALARM_NAME,
  LAMBDA_CONCURRENCY_ALARM_THRESHOLD,
  LambdaConcurrencyAlarm,
} from "./LambdaConcurrencyAlarm.ts";

describe("LambdaConcurrencyAlarm", () => {
  it("alarms when account-wide ConcurrentExecutions exceed 10% of the default quota", () => {
    const stack = new Stack();
    new LambdaConcurrencyAlarm(stack, "LambdaConcurrencyAlarm");

    const template = Template.fromStack(stack);

    template.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: LAMBDA_CONCURRENCY_ALARM_NAME,
      Namespace: "AWS/Lambda",
      MetricName: "ConcurrentExecutions",
      Statistic: "Maximum",
      Period: 300,
      Threshold: LAMBDA_CONCURRENCY_ALARM_THRESHOLD,
      ComparisonOperator: "GreaterThanThreshold",
      EvaluationPeriods: 1,
      TreatMissingData: "notBreaching",
    });

    const alarms = template.findResources("AWS::CloudWatch::Alarm");
    const alarm = Object.values(alarms)[0] as {
      Properties: { Dimensions?: unknown };
    };
    expect(alarm.Properties.Dimensions).toBeUndefined();
  });
});
