import { Stack } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, it } from "vite-plus/test";
import { COST_ALERT_TOPIC_NAME, CostAlertTopic } from "./CostAlertTopic.ts";

const EMAIL = "ops@example.com";

describe("CostAlertTopic", () => {
  it("creates an SNS topic that Budgets can publish to and emails the configured address", () => {
    const stack = new Stack();
    new CostAlertTopic(stack, "CostAlertTopic", { email: EMAIL });

    const template = Template.fromStack(stack);

    template.hasResourceProperties("AWS::SNS::Topic", {
      TopicName: COST_ALERT_TOPIC_NAME,
    });
    template.hasResourceProperties("AWS::SNS::Subscription", {
      Protocol: "email",
      Endpoint: EMAIL,
    });
    template.hasResourceProperties("AWS::SNS::TopicPolicy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Sid: "AllowBudgetsPublish",
            Action: "sns:Publish",
            Principal: { Service: "budgets.amazonaws.com" },
          }),
        ]),
      },
    });
  });
});
