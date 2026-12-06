import { z } from "zod";

const AWS_ACCOUNT_ID_PATTERN = /^\d{12}$/;
const AWS_REGION_PATTERN = /^[a-z]{2}(?:-[a-z]+)+-\d$/;
const AGENT_SPACE_ID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/** Region of the ops-account agent space. This stack deploys in us-east-1. */
export const DEVOPS_AGENT_SPACE_REGION = "us-east-2";

const DEVOPS_AGENT_SPACE_ID_MESSAGE =
  "DEVOPS_AGENT_SPACE_ID must be a UUID. '*' and values containing ':' or '/' are rejected.";

function requiredEnv(
  name: "AWS_ACCOUNT_ID" | "DEVOPS_AGENT_MONITORING_ACCOUNT_ID" | "DEVOPS_AGENT_SPACE_ID",
) {
  return z.preprocess(
    (value) => value ?? "",
    z.string().trim().min(1, `Missing required environment variable: ${name}`),
  );
}

export const accountSetupEnvSchema = z.object({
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
  DEVOPS_AGENT_MONITORING_ACCOUNT_ID: requiredEnv("DEVOPS_AGENT_MONITORING_ACCOUNT_ID").pipe(
    z
      .string()
      .regex(
        AWS_ACCOUNT_ID_PATTERN,
        "DEVOPS_AGENT_MONITORING_ACCOUNT_ID must be a 12-digit AWS account ID",
      )
      .describe("12-digit monitoring account ID that owns the DevOps Agent space"),
  ),
  DEVOPS_AGENT_SPACE_ID: requiredEnv("DEVOPS_AGENT_SPACE_ID").pipe(
    z
      .string()
      .regex(AGENT_SPACE_ID_PATTERN, DEVOPS_AGENT_SPACE_ID_MESSAGE)
      .describe("Agent space UUID. Not an ARN and not an agentspace/* wildcard."),
  ),
});

export function devopsAgentSpaceArn(monitoringAccountId: string, agentSpaceId: string): string {
  return `arn:aws:aidevops:${DEVOPS_AGENT_SPACE_REGION}:${monitoringAccountId}:agentspace/${agentSpaceId}`;
}

export type AccountSetupEnv = z.infer<typeof accountSetupEnvSchema>;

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

export function resolveAccountSetupEnv(
  env: AccountSetupEnvSource = process.env as AccountSetupEnvSource,
): AccountSetupEnv {
  const envWithFallbacks = {
    AWS_ACCOUNT_ID: env.AWS_ACCOUNT_ID ?? env.CDK_DEFAULT_ACCOUNT,
    AWS_REGION: env.AWS_REGION ?? env.CDK_DEFAULT_REGION ?? env.AWS_DEFAULT_REGION ?? undefined,
    DEVOPS_AGENT_MONITORING_ACCOUNT_ID: env.DEVOPS_AGENT_MONITORING_ACCOUNT_ID,
    DEVOPS_AGENT_SPACE_ID: env.DEVOPS_AGENT_SPACE_ID,
  };

  const parsedEnv = accountSetupEnvSchema.safeParse(envWithFallbacks);

  if (!parsedEnv.success) {
    const message = parsedEnv.error.issues.map((issue) => issue.message).join("\n");
    throw new Error(message || "Invalid environment");
  }

  return parsedEnv.data;
}
