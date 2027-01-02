import { Stack } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { Topic } from "aws-cdk-lib/aws-sns";
import { describe, it } from "vite-plus/test";
import {
  BUDGET_ACTUAL_THRESHOLD_PERCENT,
  BUDGET_FORECAST_THRESHOLD_PERCENT,
  MONTHLY_COST_BUDGET_NAME,
  MONTHLY_COST_BUDGET_USD,
  MonthlyCostBudget,
} from "./MonthlyCostBudget.ts";

describe("MonthlyCostBudget", () => {
  it("creates a $25 monthly cost budget with 80% actual and 100% forecast notifications", () => {
    const stack = new Stack();
    const alertTopic = new Topic(stack, "AlertTopic");
    new MonthlyCostBudget(stack, "MonthlyCostBudget", { alertTopic });

    const template = Template.fromStack(stack);

    template.hasResourceProperties("AWS::Budgets::Budget", {
      Budget: {
        BudgetName: MONTHLY_COST_BUDGET_NAME,
        BudgetType: "COST",
        TimeUnit: "MONTHLY",
        BudgetLimit: {
          Amount: MONTHLY_COST_BUDGET_USD,
          Unit: "USD",
        },
      },
      NotificationsWithSubscribers: Match.arrayWith([
        Match.objectLike({
          Notification: {
            NotificationType: "ACTUAL",
            ComparisonOperator: "GREATER_THAN",
            Threshold: BUDGET_ACTUAL_THRESHOLD_PERCENT,
            ThresholdType: "PERCENTAGE",
          },
        }),
        Match.objectLike({
          Notification: {
            NotificationType: "FORECASTED",
            ComparisonOperator: "GREATER_THAN",
            Threshold: BUDGET_FORECAST_THRESHOLD_PERCENT,
            ThresholdType: "PERCENTAGE",
          },
        }),
      ]),
    });
  });
});
