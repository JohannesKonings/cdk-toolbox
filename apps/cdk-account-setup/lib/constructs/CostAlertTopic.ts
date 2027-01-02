import { Aws } from "aws-cdk-lib";
import { AccountRootPrincipal, PolicyStatement, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Topic } from "aws-cdk-lib/aws-sns";
import { EmailSubscription } from "aws-cdk-lib/aws-sns-subscriptions";
import { NagSuppressions } from "cdk-nag";
import { Construct } from "constructs";

export const COST_ALERT_TOPIC_NAME = "AccountCostAlerts";

export type CostAlertTopicProps = {
  /** Loaded from the `envs` secret at synth. SNS emails this address after the subscription is confirmed. */
  readonly email: string;
};

/**
 * SNS topic for budget notifications, with an email subscription.
 * AWS Budgets publishes here. Daily Cost Anomaly Detection cannot use SNS.
 */
export class CostAlertTopic extends Construct {
  public readonly topic: Topic;

  constructor(scope: Construct, id: string, props: CostAlertTopicProps) {
    super(scope, id);

    this.topic = new Topic(this, "Topic", {
      topicName: COST_ALERT_TOPIC_NAME,
      displayName: "Account cost alerts",
      enforceSSL: true,
    });

    this.topic.addToResourcePolicy(
      new PolicyStatement({
        sid: "AllowBudgetsPublish",
        principals: [new ServicePrincipal("budgets.amazonaws.com")],
        actions: ["sns:Publish"],
        resources: [this.topic.topicArn],
        conditions: {
          StringEquals: {
            "aws:SourceAccount": Aws.ACCOUNT_ID,
          },
          ArnLike: {
            "aws:SourceArn": `arn:${Aws.PARTITION}:budgets::${Aws.ACCOUNT_ID}:*`,
          },
        },
      }),
    );

    this.topic.addToResourcePolicy(
      new PolicyStatement({
        sid: "AllowAccountOwner",
        principals: [new AccountRootPrincipal()],
        actions: [
          "sns:GetTopicAttributes",
          "sns:SetTopicAttributes",
          "sns:AddPermission",
          "sns:RemovePermission",
          "sns:DeleteTopic",
          "sns:Subscribe",
          "sns:ListSubscriptionsByTopic",
          "sns:Publish",
        ],
        resources: [this.topic.topicArn],
      }),
    );

    this.topic.addSubscription(new EmailSubscription(props.email));

    NagSuppressions.addResourceSuppressions(this.topic, [
      {
        id: "AwsSolutions-SNS2",
        reason:
          "Budget and cost-alert email does not carry secret payloads. AWS managed SNS encryption is enough, and the account key lives on the foundation stack.",
      },
      {
        id: "AwsSolutions-SNS3",
        reason:
          "enforceSSL is set. The remaining HTTP publish path is blocked by the topic policy that CDK attaches for SSL.",
      },
    ]);
    NagSuppressions.addResourceSuppressions(
      this.topic,
      [
        {
          id: "Serverless-SNSRedrivePolicy",
          reason:
            "The only subscriber is an email address. SNS email subscriptions do not support a dead-letter queue. Failed deliveries stay in the SNS email retry path, and the recipient confirms the subscription.",
        },
      ],
      true,
    );
  }
}
