import { z } from "zod";

const AWS_ACCOUNT_ID_PATTERN = /^\d{12}$/;
const AWS_REGION_PATTERN = /^[a-z]{2}(?:-[a-z]+)+-\d$/;
const AGENT_SPACE_ARN_PATTERN = /^arn:aws:aidevops:[a-z0-9-]+:\d{12}:agentspace\/[A-Za-z0-9-]+$/;

const DEVOPS_AGENT_SPACE_ARN_MESSAGE =
  "DEVOPS_AGENT_SPACE_ARN must be an exact agent space ARN (arn:aws:aidevops:<region>:<account-id>:agentspace/<id>), not agentspace/*";

function requiredEnv(
  name: "AWS_ACCOUNT_ID" | "DEVOPS_AGENT_OPS_ACCOUNT_ID" | "DEVOPS_AGENT_SPACE_ARN",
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
  DEVOPS_AGENT_OPS_ACCOUNT_ID: requiredEnv("DEVOPS_AGENT_OPS_ACCOUNT_ID").pipe(
    z
      .string()
      .regex(
        AWS_ACCOUNT_ID_PATTERN,
        "DEVOPS_AGENT_OPS_ACCOUNT_ID must be a 12-digit AWS account ID",
      )
      .describe("12-digit ops account ID that owns the DevOps Agent space"),
  ),
  DEVOPS_AGENT_SPACE_ARN: requiredEnv("DEVOPS_AGENT_SPACE_ARN").pipe(
    z
      .string()
      .regex(AGENT_SPACE_ARN_PATTERN, DEVOPS_AGENT_SPACE_ARN_MESSAGE)
      .describe("Exact DevOps Agent space ARN. Not an agentspace/* wildcard."),
  ),
});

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
    DEVOPS_AGENT_OPS_ACCOUNT_ID: env.DEVOPS_AGENT_OPS_ACCOUNT_ID,
    DEVOPS_AGENT_SPACE_ARN: env.DEVOPS_AGENT_SPACE_ARN,
  };

  const parsedEnv = accountSetupEnvSchema.safeParse(envWithFallbacks);

  if (!parsedEnv.success) {
    const message = parsedEnv.error.issues.map((issue) => issue.message).join("\n");
    throw new Error(message || "Invalid environment");
  }

  return parsedEnv.data;
}
