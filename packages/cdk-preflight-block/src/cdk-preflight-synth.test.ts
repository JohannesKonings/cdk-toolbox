import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { App, Stack } from "aws-cdk-lib";
import * as logs from "aws-cdk-lib/aws-logs";
import { Preflight } from "cdk-preflight";
import { describe, expect, it } from "vite-plus/test";

describe("cdk-preflight synth", () => {
  it("fails synthesis when a log metric filter pattern leaves a bracket open", () => {
    const app = new App({
      outdir: mkdtempSync(join(tmpdir(), "cdk-preflight-violation-")),
    });
    const stack = new Stack(app, "Fixture");
    const logGroup = new logs.LogGroup(stack, "Logs");
    new logs.MetricFilter(stack, "ErrorFilter", {
      logGroup,
      metricNamespace: "Pipeline",
      metricName: "Errors",
      filterPattern: logs.FilterPattern.literal("[time, level=ERROR, msg"),
    });
    Preflight.apply(app);

    expect(() => app.synth()).toThrow(/pf-logs-filter-pattern-bracket/);
  });

  it("synthesizes a closed filter pattern", () => {
    const app = new App({
      outdir: mkdtempSync(join(tmpdir(), "cdk-preflight-valid-")),
    });
    const stack = new Stack(app, "Fixture");
    const logGroup = new logs.LogGroup(stack, "Logs");
    new logs.MetricFilter(stack, "ErrorFilter", {
      logGroup,
      metricNamespace: "Pipeline",
      metricName: "Errors",
      filterPattern: logs.FilterPattern.literal("[time, level=ERROR, msg]"),
    });
    Preflight.apply(app);

    expect(() => app.synth()).not.toThrow();
  });
});
