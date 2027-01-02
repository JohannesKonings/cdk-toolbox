import { Stack } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, it } from "vite-plus/test";
import {
  COST_ANOMALY_IMPACT_USD,
  COST_ANOMALY_MONITOR_NAME,
  COST_ANOMALY_SUBSCRIPTION_NAME,
  CostAnomalyDetection,
} from "./CostAnomalyDetection.ts";

const EMAIL = "ops@example.com";

describe("CostAnomalyDetection", () => {
  it("monitors cost per AWS service and emails daily when impact is at least $1", () => {
    const stack = new Stack();
    new CostAnomalyDetection(stack, "CostAnomalyDetection", { email: EMAIL });

    const template = Template.fromStack(stack);

    template.hasResourceProperties("AWS::CE::AnomalyMonitor", {
      MonitorName: COST_ANOMALY_MONITOR_NAME,
      MonitorType: "DIMENSIONAL",
      MonitorDimension: "SERVICE",
    });
    template.hasResourceProperties("AWS::CE::AnomalySubscription", {
      SubscriptionName: COST_ANOMALY_SUBSCRIPTION_NAME,
      Frequency: "DAILY",
      Subscribers: [{ Type: "EMAIL", Address: EMAIL }],
      ThresholdExpression: JSON.stringify({
        Dimensions: {
          Key: "ANOMALY_TOTAL_IMPACT_ABSOLUTE",
          MatchOptions: ["GREATER_THAN_OR_EQUAL"],
          Values: [String(COST_ANOMALY_IMPACT_USD)],
        },
      }),
    });
  });
});
