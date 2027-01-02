import { CfnAnomalyMonitor, CfnAnomalySubscription } from "aws-cdk-lib/aws-ce";
import { Construct } from "constructs";

export const COST_ANOMALY_MONITOR_NAME = "AccountServiceCostAnomalyMonitor";
export const COST_ANOMALY_SUBSCRIPTION_NAME = "AccountDailyCostAnomalyAlerts";
/** Alert when an anomaly's total impact is at least this many dollars. AWS match option is GREATER_THAN_OR_EQUAL. */
export const COST_ANOMALY_IMPACT_USD = 1;

export type CostAnomalyDetectionProps = {
  readonly email: string;
};

/**
 * Account-level Cost Anomaly Detection: one AWS-managed monitor per service,
 * and a daily email subscription for anomalies whose total impact is at least $1.
 *
 * Daily frequency accepts email subscribers only. SNS is available for IMMEDIATE
 * frequency, which this account does not use.
 */
export class CostAnomalyDetection extends Construct {
  public readonly monitor: CfnAnomalyMonitor;
  public readonly subscription: CfnAnomalySubscription;

  constructor(scope: Construct, id: string, props: CostAnomalyDetectionProps) {
    super(scope, id);

    this.monitor = new CfnAnomalyMonitor(this, "Monitor", {
      monitorName: COST_ANOMALY_MONITOR_NAME,
      monitorType: "DIMENSIONAL",
      monitorDimension: "SERVICE",
    });

    this.subscription = new CfnAnomalySubscription(this, "Subscription", {
      subscriptionName: COST_ANOMALY_SUBSCRIPTION_NAME,
      frequency: "DAILY",
      monitorArnList: [this.monitor.attrMonitorArn],
      subscribers: [
        {
          type: "EMAIL",
          address: props.email,
        },
      ],
      thresholdExpression: JSON.stringify({
        Dimensions: {
          Key: "ANOMALY_TOTAL_IMPACT_ABSOLUTE",
          MatchOptions: ["GREATER_THAN_OR_EQUAL"],
          Values: [String(COST_ANOMALY_IMPACT_USD)],
        },
      }),
    });
  }
}
