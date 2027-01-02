import { Stack } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vite-plus/test";
import { githubActionsOidcConfig } from "../app-config.ts";
import { GitHubActionsOidcSetup } from "./GitHubActionsOidcSetup.ts";

describe("GitHubActionsOidcSetup", () => {
  it("creates a GitHub OIDC provider and a deploy role for JohannesKonings/cdk-toolbox", () => {
    const stack = new Stack();
    const gitHubActionsOidcSetup = new GitHubActionsOidcSetup(stack, "GitHubActionsOidcSetup", {
      config: githubActionsOidcConfig,
    });

    const template = Template.fromStack(stack);

    expect(gitHubActionsOidcSetup.oidcProvider).toBeDefined();
    expect(gitHubActionsOidcSetup.deployRole).toBeDefined();

    template.hasResourceProperties("AWS::IAM::OIDCProvider", {
      Url: "https://token.actions.githubusercontent.com",
      ClientIdList: ["sts.amazonaws.com"],
    });

    template.hasResourceProperties("AWS::IAM::Role", {
      RoleName: "GitHubActionsCdkDeployRole",
      AssumeRolePolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: "sts:AssumeRoleWithWebIdentity",
            Effect: "Allow",
            Condition: {
              StringEquals: {
                "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
              },
              StringLike: {
                "token.actions.githubusercontent.com:sub":
                  "repo:JohannesKonings@14806640/cdk-toolbox@1409112948:*",
              },
            },
          }),
        ]),
      },
    });

    const resourcesJson = JSON.stringify(template.toJSON().Resources);
    expect(resourcesJson).toContain("cdk-hnb659fds-deploy-role-");
    expect(resourcesJson).toContain("cdk-hnb659fds-file-publishing-role-");
    expect(resourcesJson).toContain("cdk-hnb659fds-image-publishing-role-");
    expect(resourcesJson).toContain("cdk-hnb659fds-lookup-role-");
    expect(resourcesJson).toContain("cdk-hnb659fds-cfn-exec-role-");
    expect(resourcesJson).toContain("-us-east-1");
    expect(resourcesJson).toContain("-us-east-2");
    expect(resourcesJson).toContain("secretsmanager:GetSecretValue");
    expect(resourcesJson).toContain("secret:envs-");
    expect(resourcesJson).toContain("kms:Decrypt");
    expect(resourcesJson).not.toContain("AdministratorAccess");
  });
});
