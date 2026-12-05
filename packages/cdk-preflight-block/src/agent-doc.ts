import { CDK_PREFLIGHT_VERSION, MINIMUM_AWS_CDK_LIB } from "./cdk-preflight-version.ts";

export const cdkPreflightAgentDoc = `# cdk-preflight

cdk-preflight is a Rego rule pack. \`Preflight.apply(app)\` runs it through the CloudFormation validation engine bundled in \`aws-cdk-lib\` (>= ${MINIMUM_AWS_CDK_LIB}). The block pins \`cdk-preflight\` at ${CDK_PREFLIGHT_VERSION} on the CDK app package.

Rules run on the machine during synthesis. They do not call AWS unless the app opts in with \`checkQuotas: true\`.

## When synth fails

With the default \`enforce: true\`, each violation fails \`cdk synth\`. The CLI prints one error per finding, then the construct trace, and synthesis exits with an error. A template that is known to fail at deploy time does not leave the machine.

\`\`\`text
ERROR idle_timeout.timeout_seconds is 5000 but must be between 1 and 4000 seconds (cdk-preflight)
   MyStack/Alb/Resource (Alb16C2F182) aws-cdk-lib.aws_elasticloadbalancingv2.CfnLoadBalancer

Synthesis finished with errors
\`\`\`

An engine failure on a template is reported as \`pf-engine-error\` and fails that stack. \`pf-engine-error\` is not a bundled rule and cannot be listed in \`exclude\`.

## Warn instead of failing

Pass \`enforce: false\`. Findings become warnings and synthesis continues. The warning text includes the acknowledgement id.

\`\`\`ts
Preflight.apply(app, { enforce: false });
\`\`\`

\`\`\`text
WARNING idle_timeout.timeout_seconds is 5000 but must be between 1 and 4000 seconds (CloudFormation Validate)
   MyStack/Alb (Alb) aws-cdk-lib.aws_elasticloadbalancingv2.CfnLoadBalancer
   Acknowledge with 'CloudFormation-Validate::pf-elbv2-lb-idle-timeout-range'
\`\`\`

Observe-only findings for stacks nested in a Stage are written to \`cdk.out/validation-report.json\`. The CDK CLI does not print those findings. Enforce mode still fails synthesis for them.

## Suppress a rule or one finding

Disable a rule for the whole app by id:

\`\`\`ts
Preflight.apply(app, { exclude: ["pf-logs-filter-pattern-bracket"] });
\`\`\`

Acknowledge one finding on one construct. Use the id prefix the synth output prints: \`cdk-preflight::\` when enforce mode fails the synth, and \`CloudFormation-Validate::\` when \`enforce\` is false.

\`\`\`ts
import { Validations } from "aws-cdk-lib";

Validations.of(construct).acknowledge({
  id: "cdk-preflight::pf-logs-filter-pattern-bracket",
  reason: "log group is written by a legacy producer; pattern is fixed upstream",
});
\`\`\`
`;
