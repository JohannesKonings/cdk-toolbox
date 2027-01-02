import type { ITopic } from "aws-cdk-lib/aws-sns";
import { CfnBudget } from "aws-cdk-lib/aws-budgets";
import { Construct } from "constructs";

export const MONTHLY_COST_BUDGET_NAME = "AccountMonthlyCostBudget";
export const MONTHLY_COST_BUDGET_USD = 25;
export const BUDGET_ACTUAL_THRESHOLD_PERCENT = 80;
export const BUDGET_FORECAST_THRESHOLD_PERCENT = 100;

export type MonthlyCostBudgetProps = {
  readonly alertTopic: ITopic;
};

/**
 * $25 monthly cost budget. Notifies at 80% of actual spend and at 100% of
 * forecasted spend. Both notifications publish to the cost-alert SNS topic.
 */
export class MonthlyCostBudget extends Construct {
  public readonly budget: CfnBudget;

  constructor(scope: Construct, id: string, props: MonthlyCostBudgetProps) {
    super(scope, id);

    const snsSubscriber = {
      subscriptionType: "SNS",
      address: props.alertTopic.topicArn,
    };

    this.budget = new CfnBudget(this, "Budget", {
      budget: {
        budgetName: MONTHLY_COST_BUDGET_NAME,
        budgetType: "COST",
        timeUnit: "MONTHLY",
        budgetLimit: {
          amount: MONTHLY_COST_BUDGET_USD,
          unit: "USD",
        },
      },
      notificationsWithSubscribers: [
        {
          notification: {
            notificationType: "ACTUAL",
            comparisonOperator: "GREATER_THAN",
            threshold: BUDGET_ACTUAL_THRESHOLD_PERCENT,
            thresholdType: "PERCENTAGE",
          },
          subscribers: [snsSubscriber],
        },
        {
          notification: {
            notificationType: "FORECASTED",
            comparisonOperator: "GREATER_THAN",
            threshold: BUDGET_FORECAST_THRESHOLD_PERCENT,
            thresholdType: "PERCENTAGE",
          },
          subscribers: [snsSubscriber],
        },
      ],
    });
  }
}
