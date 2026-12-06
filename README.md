# cdk-toolbox

vite-plus monorepo for shared CDK constructs and deployment apps. The published package is `@jaykingson/cdk-toolbox` (MIT).

## Layout

| Path                         | Purpose                                              |
| ---------------------------- | ---------------------------------------------------- |
| `packages/cdk-constructs`    | Shared CDK constructs (placeholder)                  |
| `apps/cdk-account-setup`     | Account-wide bootstrap (permanent)                   |
| `apps/cdk-app-ephemeral`     | Ephemeral PR stacks (deploy on PR, destroy on merge) |
| `apps/cdk-app-non-ephemeral` | Permanent main stack (deploy on main only)           |

## Scaffold

`@jaykingson/cdk-toolbox/vite-plus-base` is a vite-plus-base plugin. It owns `apps/cdk-app` and `apps/cdk-account-setup`. Setup creates those directories and names the packages `cdk-app` and `cdk-account-setup`. Each app is an empty shell: CDK devDependencies, `check-synth` and `check-all`, a CDK entry, `cdk.json`, `vite.config.ts`, and one stack with no resources. The repository owner decides what those stacks create. Any other package that lists the preset only receives the CDK devDependencies.

```bash
vp create @jaykingson:monorepo -- --plugins @jaykingson/cdk-toolbox
```

## Quick start

```bash
vp install
vp check
vp run -r test
vp run -r build
```

## CDK commands

```bash
vp -C apps/cdk-account-setup exec cdk synth
vp -C apps/cdk-app-ephemeral exec cdk synth
vp -C apps/cdk-app-non-ephemeral exec cdk synth
```

## GitHub Actions prerequisites

- `AWS_ROLE_TO_ASSUME` secret: ARN of `GitHubActionsCdkDeployRole` from `AccountSetupStack` (`GitHubActionsDeployRoleArn`). The first account-setup deploy is local; later workflow runs assume this role.
- `CDK_DEFAULT_ACCOUNT` is set from OIDC credentials in deploy workflows
- `envs` secret in `us-east-2`: JSON key `OPS_AGENT_MONITORING_ACCOUNT_ID` (12-digit monitoring account ID). Varlock loads it at synth. The Ops Agent role trust uses a dynamic reference, so the template has no account id. Create `AccountFoundationStack` before that key exists (`ACCOUNT_FOUNDATION_ONLY=1`). See `apps/cdk-account-setup/README.md`.
