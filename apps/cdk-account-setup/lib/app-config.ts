import { z } from "zod";
import { ENVS_SECRET_NAME } from "./constructs/EnvsSecret.ts";

const AWS_ACCOUNT_ID_PATTERN = /^\d{12}$/;
const AWS_REGION_PATTERN = /^[a-z]{2}(?:-[a-z]+)+-\d$/;

/**
 * Region of the monitoring-account Ops Agent spaces and of the `envs` secret.
 * AccountSetupStack stays in us-east-1. The role stack uses this region so
 * Secrets Manager dynamic references resolve.
 */
export const OPS_AGENT_SPACE_REGION = "us-east-2";

const OPS_AGENT_MONITORING_ACCOUNT_REFERENCE = `{{resolve:secretsmanager:${ENVS_SECRET_NAME}:SecretString:OPS_AGENT_MONITORING_ACCOUNT_ID::}}`;

const COST_ALERT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requiredEnv(
  name: "AWS_ACCOUNT_ID" | "OPS_AGENT_MONITORING_ACCOUNT_ID" | "COST_ALERT_EMAIL",
) {
  return z.preprocess(
    (value) => value ?? "",
    z.string().trim().min(1, `Missing required environment variable: ${name}`),
  );
}

const accountIdFields = {
  AWS_ACCOUNT_ID: requiredEnv("AWS_ACCOUNT_ID").pipe(
    z
      .string()
      .regex(AWS_ACCOUNT_ID_PATTERN, "AWS_ACCOUNT_ID must be a 12-digit AWS account ID")
      .describe("12-digit AWS account ID, for example 123456789012"),
  ),
  AWS_REGION: z.preprocess(
    (value) => (value === undefined || value === null || value === "" ? undefined : value),
    z
      .string()
      .regex(AWS_REGION_PATTERN, "AWS_REGION must look like an AWS region, for example us-east-1")
      .describe("Optional AWS region identifier, for example us-east-1")
      .optional(),
  ),
};

export const accountFoundationEnvSchema = z.object(accountIdFields);

export const accountSetupEnvSchema = accountFoundationEnvSchema.extend({
  OPS_AGENT_MONITORING_ACCOUNT_ID: requiredEnv("OPS_AGENT_MONITORING_ACCOUNT_ID").pipe(
    z
      .string()
      .regex(
        AWS_ACCOUNT_ID_PATTERN,
        "OPS_AGENT_MONITORING_ACCOUNT_ID must be a 12-digit AWS account ID",
      )
      .describe("12-digit monitoring account ID that owns the Ops Agent spaces"),
  ),
  COST_ALERT_EMAIL: requiredEnv("COST_ALERT_EMAIL").pipe(
    z
      .string()
      .regex(COST_ALERT_EMAIL_PATTERN, "COST_ALERT_EMAIL must be an email address")
      .describe("Email address that receives budget and daily cost-anomaly alerts"),
  ),
});

export type AccountFoundationEnv = z.infer<typeof accountFoundationEnvSchema>;
export type AccountSetupEnv = z.infer<typeof accountSetupEnvSchema>;

/** Trust SourceArn for every agent space in the monitoring account. Plain string so CloudFormation resolves the dynamic reference. */
export function opsAgentSourceArnReference(): string {
  return `arn:aws:aidevops:${OPS_AGENT_SPACE_REGION}:${OPS_AGENT_MONITORING_ACCOUNT_REFERENCE}:agentspace/*`;
}

export function opsAgentMonitoringAccountReference(): string {
  return OPS_AGENT_MONITORING_ACCOUNT_REFERENCE;
}

export const githubActionsOidcConfig = {
  oidcUrl: "https://token.actions.githubusercontent.com",
  oidcAudience: "sts.amazonaws.com",
  allowedRepository: "JohannesKonings/cdk-toolbox",
  // Immutable OIDC subjects are on for this repo, so `sub` is
  // repo:<owner>@<owner id>/<repo>@<repo id>:...
  // and not repo:JohannesKonings/cdk-toolbox:...
  allowedRepositorySub: "repo:JohannesKonings@14806640/cdk-toolbox@1409112948:*",
} as const;

export type GitHubActionsOidcConfig = typeof githubActionsOidcConfig;

type AccountSetupEnvFallbackSource =
  | "CDK_DEFAULT_ACCOUNT"
  | "CDK_DEFAULT_REGION"
  | "AWS_DEFAULT_REGION";

type AccountSetupEnvSource = Partial<
  Record<keyof AccountSetupEnv | AccountSetupEnvFallbackSource, string | undefined>
>;

function accountIdFrom(env: AccountSetupEnvSource) {
  return {
    AWS_ACCOUNT_ID: env.AWS_ACCOUNT_ID ?? env.CDK_DEFAULT_ACCOUNT,
    AWS_REGION: env.AWS_REGION ?? env.CDK_DEFAULT_REGION ?? env.AWS_DEFAULT_REGION ?? undefined,
  };
}

function throwEnvError(message: string, missingOpsAgentKey: boolean): never {
  const hint = missingOpsAgentKey
    ? `\nDeploy AccountFoundationStack first with ACCOUNT_FOUNDATION_ONLY=1, add OPS_AGENT_MONITORING_ACCOUNT_ID (12 digits), COST_ALERT_EMAIL, GROK_BOT_ALARM_WEBHOOK_URL, and GROK_BOT_ALARM_WEBHOOK_TOKEN to the envs secret in ${OPS_AGENT_SPACE_REGION}, then synth again.`
    : "";
  throw new Error(`${message}${hint}`);
}

export function resolveAccountFoundationEnv(
  env: AccountSetupEnvSource = process.env as AccountSetupEnvSource,
): AccountFoundationEnv {
  const parsedEnv = accountFoundationEnvSchema.safeParse(accountIdFrom(env));
  if (!parsedEnv.success) {
    throwEnvError(parsedEnv.error.issues.map((issue) => issue.message).join("\n"), false);
  }
  return parsedEnv.data;
}

export function resolveAccountSetupEnv(
  env: AccountSetupEnvSource = process.env as AccountSetupEnvSource,
): AccountSetupEnv {
  const parsedEnv = accountSetupEnvSchema.safeParse({
    ...accountIdFrom(env),
    OPS_AGENT_MONITORING_ACCOUNT_ID: env.OPS_AGENT_MONITORING_ACCOUNT_ID,
    COST_ALERT_EMAIL: env.COST_ALERT_EMAIL,
  });

  if (!parsedEnv.success) {
    const message = parsedEnv.error.issues.map((issue) => issue.message).join("\n");
    throwEnvError(
      message,
      message.includes("OPS_AGENT_MONITORING_ACCOUNT_ID") || message.includes("COST_ALERT_EMAIL"),
    );
  }

  return parsedEnv.data;
}
