import { Stack } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import {
  GROK_BOT_ALARM_WEBHOOK_TOKEN_KEY,
  GROK_BOT_ALARM_WEBHOOK_URL_KEY,
  GrokBotAlarmForwarding,
} from "./GrokBotAlarmForwarding.ts";

describe("GrokBotAlarmForwarding", () => {
  it("posts CloudWatch Alarm State Change events to the webhook with a Bearer token from envs", () => {
    const stack = new Stack();
    new GrokBotAlarmForwarding(stack, "GrokBotAlarmForwarding");

    const template = Template.fromStack(stack);
    const resourcesJson = JSON.stringify(template.toJSON());

    template.hasResourceProperties("AWS::Events::Connection", {
      Name: "GrokBotAlarmWebhook",
      AuthorizationType: "API_KEY",
      AuthParameters: {
        ApiKeyAuthParameters: {
          ApiKeyName: "Authorization",
        },
      },
    });
    template.hasResourceProperties("AWS::Events::ApiDestination", {
      Name: "GrokBotAlarmWebhook",
      HttpMethod: "POST",
      InvocationEndpoint: `{{resolve:secretsmanager:envs:SecretString:${GROK_BOT_ALARM_WEBHOOK_URL_KEY}::}}`,
    });
    template.hasResourceProperties("AWS::Events::Rule", {
      Name: "GrokBotAlarmStateChange",
      EventPattern: {
        source: ["aws.cloudwatch"],
        "detail-type": ["CloudWatch Alarm State Change"],
        detail: {
          state: {
            value: ["ALARM"],
          },
        },
      },
      Targets: Match.arrayWith([
        Match.objectLike({
          RetryPolicy: {
            MaximumRetryAttempts: 185,
          },
        }),
      ]),
    });
    template.hasResourceProperties("AWS::SQS::Queue", {
      QueueName: "GrokBotAlarmForwardingDlq",
    });

    expect(resourcesJson).toContain(
      `Bearer {{resolve:secretsmanager:envs:SecretString:${GROK_BOT_ALARM_WEBHOOK_TOKEN_KEY}::}}`,
    );
    expect(resourcesJson).not.toContain("https://");
  });
});
