import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import { AccountMonitoringStack } from "./account-monitoring-stack.ts";

describe("AccountMonitoringStack", () => {
  it("composes cost alerts, the Lambda concurrency alarm, and Grok Bot alarm forwarding", () => {
    const stack = new AccountMonitoringStack(new App(), "AccountMonitoringStack", {
      env: { account: "123456789012", region: "us-east-2" },
      costAlertEmail: "ops@example.com",
    });

    const template = Template.fromStack(stack);

    template.resourceCountIs("AWS::CE::AnomalyMonitor", 1);
    template.resourceCountIs("AWS::CE::AnomalySubscription", 1);
    template.resourceCountIs("AWS::Budgets::Budget", 1);
    template.resourceCountIs("AWS::SNS::Topic", 1);
    template.resourceCountIs("AWS::CloudWatch::Alarm", 1);
    template.resourceCountIs("AWS::Events::Rule", 1);
    template.resourceCountIs("AWS::Events::ApiDestination", 1);
    template.resourceCountIs("AWS::Lambda::Function", 0);
    template.resourceCountIs("AWS::DynamoDB::Table", 0);

    template.hasOutput("CostAlertTopicArn", {});
    template.hasOutput("LambdaConcurrencyAlarmArn", {});
    template.hasOutput("GrokBotAlarmRuleArn", {});
    template.hasOutput("GrokBotAlarmDlqArn", {});

    const resourcesJson = JSON.stringify(template.toJSON());
    expect(resourcesJson).not.toContain("GROK_BOT_ALARM_WEBHOOK_TOKEN=");
    expect(resourcesJson).toContain(
      "{{resolve:secretsmanager:envs:SecretString:GROK_BOT_ALARM_WEBHOOK_URL::}}",
    );
  });
});
