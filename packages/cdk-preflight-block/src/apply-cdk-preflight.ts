import { cdkPreflightAgentDoc } from "./agent-doc.ts";
import { CDK_PREFLIGHT_VERSION, MINIMUM_AWS_CDK_LIB } from "./cdk-preflight-version.ts";

type IntakeNode = Record<string, unknown>;

type CdkAppTarget = {
  directory: string[];
  packageName: string;
  packageJson: string;
  entryPath: string[];
  entrySource: string | undefined;
  cdkLibSpec: string | undefined;
};

export type CdkPreflightCreation = {
  files?: Record<string, unknown>;
  scripts?: { phase: number; commands: string[] }[];
  suggestions?: string[];
};

const ENTRY_EXTENSION = String.raw`\.(?:ts|mts|cts|js|mjs|cjs)`;
const NEW_APP_LINE = new RegExp(
  String.raw`^.*\bnew\s+(?:[\w.]+\.)?App\s*\([^;\n]*\)\s*;?[^\S\n]*$`,
  "m",
);
const APP_BINDING_LINE = /^(?:export\s+)?(?:const|let|var)\s+app\s*=\s*.+$/m;
const PREFLIGHT_APPLY = /Preflight\.apply\s*\(/;
const PREFLIGHT_IMPORT = /from\s+["']cdk-preflight["']|require\(\s*["']cdk-preflight["']\s*\)/;

export function applyCdkPreflight(files: IntakeNode | undefined): CdkPreflightCreation {
  if (!files) {
    return {};
  }

  const catalog = readCatalog(fileText(files["pnpm-workspace.yaml"]));
  const suggestions: string[] = [];
  const produced: IntakeNode = {};
  let install = false;
  let sawCdkApp = false;

  for (const app of findCdkApps(files)) {
    sawCdkApp = true;
    const decision = decideApp(app, catalog);
    if (decision.action === "skip") {
      suggestions.push(decision.suggestion);
      continue;
    }

    const packageJson = addCdkPreflightDependency(app.packageJson);
    if (packageJson !== app.packageJson) {
      install = true;
      setNested(produced, [...app.directory, "package.json"], packageJson);
    }

    if (decision.entry !== undefined && decision.entry !== app.entrySource) {
      setNested(produced, app.entryPath, decision.entry);
    }
  }

  if (sawCdkApp) {
    const docPath = ["docs", "agents", "cdk-preflight.md"];
    const existingDoc = fileText(lookup(files, docPath));
    if (existingDoc !== cdkPreflightAgentDoc) {
      setNested(produced, docPath, cdkPreflightAgentDoc);
    }
  }

  return {
    ...(Object.keys(produced).length > 0 ? { files: produced } : {}),
    ...(install ? { scripts: [{ phase: 0, commands: ["vp install"] }] } : {}),
    ...(suggestions.length > 0 ? { suggestions } : {}),
  };
}

function decideApp(
  app: CdkAppTarget,
  catalog: Map<string, string>,
): { action: "write"; entry: string | undefined } | { action: "skip"; suggestion: string } {
  const label = app.packageName || app.directory.join("/") || ".";
  const version = describeCdkLib(app.cdkLibSpec, catalog);
  if (!version.ok) {
    return {
      action: "skip",
      suggestion: `Skip ${label}: ${version.detail} cdk-preflight needs aws-cdk-lib >= ${MINIMUM_AWS_CDK_LIB}. Raise aws-cdk-lib and re-run vp run bingo.`,
    };
  }

  if (app.entrySource === undefined) {
    const entry = app.entryPath.slice(app.directory.length).join("/");
    return {
      action: "skip",
      suggestion: `Skip ${label}: cdk.json app entry ${entry} is not in the bingo file snapshot, so Preflight.apply(app) was not inserted. vite-plus-base transition intake has to include that file.`,
    };
  }

  const patched = patchCdkEntry(app.entrySource);
  if (patched.reason) {
    const entry = app.entryPath.slice(app.directory.length).join("/");
    return {
      action: "skip",
      suggestion: `Skip ${label}: ${entry} ${patched.reason} Add \`import { Preflight } from "cdk-preflight"\` and \`Preflight.apply(app)\` after the app is created.`,
    };
  }

  return { action: "write", entry: patched.source };
}

function describeCdkLib(
  spec: string | undefined,
  catalog: Map<string, string>,
): { ok: true } | { ok: false; detail: string } {
  if (!spec) {
    return { ok: false, detail: "aws-cdk-lib is not a dependency." };
  }

  const resolved =
    spec === "catalog:" || spec.startsWith("catalog:") ? catalog.get("aws-cdk-lib") : spec;
  if (!resolved) {
    return { ok: false, detail: `could not resolve aws-cdk-lib specifier "${spec}".` };
  }

  const match = resolved.match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) {
    return { ok: false, detail: `could not read an aws-cdk-lib version from "${spec}".` };
  }

  const version = [Number(match[1]), Number(match[2]), Number(match[3])];
  const required = [2, 267, 0];
  for (let index = 0; index < required.length; index += 1) {
    if (version[index]! > required[index]!) {
      return { ok: true };
    }
    if (version[index]! < required[index]!) {
      return { ok: false, detail: `aws-cdk-lib ${match[0]} is below ${MINIMUM_AWS_CDK_LIB}.` };
    }
  }

  return { ok: true };
}

function readDevDependencies(packageJson: Record<string, unknown>): Record<string, string> {
  const existing = packageJson.devDependencies;
  if (!existing || typeof existing !== "object" || Array.isArray(existing)) {
    return {};
  }

  return { ...(existing as Record<string, string>) };
}

function addCdkPreflightDependency(packageJsonText: string): string {
  const packageJson = JSON.parse(packageJsonText) as Record<string, unknown>;
  const devDependencies = readDevDependencies(packageJson);
  if (devDependencies["cdk-preflight"]) {
    return packageJsonText;
  }

  devDependencies["cdk-preflight"] = CDK_PREFLIGHT_VERSION;
  packageJson.devDependencies = devDependencies;
  return `${JSON.stringify(packageJson, null, 2)}\n`;
}

export function patchCdkEntry(source: string): { source: string; reason?: string } {
  if (PREFLIGHT_APPLY.test(source)) {
    return { source: ensurePreflightImport(source) };
  }

  const appLine = findAppLine(source);
  if (!appLine) {
    return {
      source,
      reason: "has no `const app = ...` binding and no `new App(...)`.",
    };
  }

  const withCall = source.replace(
    appLine.line,
    () => `${appLine.line}\nPreflight.apply(${appLine.varName});`,
  );
  return { source: ensurePreflightImport(withCall) };
}

function findAppLine(source: string): { line: string; varName: string } | undefined {
  const constructed = source.match(NEW_APP_LINE);
  if (constructed) {
    const varMatch = constructed[0].match(/(?:const|let|var)\s+(\w+)\s*=/);
    return { line: constructed[0], varName: varMatch?.[1] ?? "app" };
  }

  const binding = source.match(APP_BINDING_LINE);
  if (binding) {
    return { line: binding[0], varName: "app" };
  }

  return undefined;
}

function ensurePreflightImport(source: string): string {
  if (PREFLIGHT_IMPORT.test(source)) {
    return source;
  }

  const quote = source.match(/from\s+(['"])/)?.[1] === "'" ? "'" : '"';
  const importLine = `import { Preflight } from ${quote}cdk-preflight${quote};`;
  const shebang = source.match(/^(?:#![^\n]*\n)?(?:\s*(['"])use strict\1;?[^\S\n]*\n)?/);
  const head = shebang?.[0] ?? "";
  let rest = source.slice(head.length);
  let imports = "";

  while (true) {
    const statement = rest.match(/^import\b[\s\S]*?;[^\S\n]*\n/);
    if (!statement) {
      break;
    }
    imports += statement[0];
    rest = rest.slice(statement[0].length);
  }

  return `${head}${imports}${importLine}\n${rest}`;
}

function findCdkApps(files: IntakeNode): CdkAppTarget[] {
  const apps: CdkAppTarget[] = [];

  walk(files, [], (directory, node) => {
    const packageJson = fileText(node["package.json"]);
    const cdkJsonText = fileText(node["cdk.json"]);
    if (!packageJson || !cdkJsonText) {
      return;
    }

    let cdkJson: { app?: unknown };
    let packageData: Record<string, unknown>;
    try {
      cdkJson = JSON.parse(cdkJsonText) as { app?: unknown };
      packageData = JSON.parse(packageJson) as Record<string, unknown>;
    } catch {
      return;
    }

    if (typeof cdkJson.app !== "string") {
      return;
    }

    const entryMatch = cdkJson.app.match(new RegExp(String.raw`(\S+${ENTRY_EXTENSION})\b`));
    if (!entryMatch?.[1]) {
      return;
    }

    const entryPath = [...directory, ...entryMatch[1].split("/")];
    apps.push({
      directory,
      packageName: typeof packageData.name === "string" ? packageData.name : directory.join("/"),
      packageJson,
      entryPath,
      entrySource: fileText(lookup(files, entryPath)),
      cdkLibSpec: cdkLibSpec(packageData),
    });
  });

  return apps;
}

function cdkLibSpec(packageData: Record<string, unknown>): string | undefined {
  for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
    const deps = packageData[field];
    if (!deps || typeof deps !== "object" || Array.isArray(deps)) {
      continue;
    }
    const spec = (deps as Record<string, unknown>)["aws-cdk-lib"];
    if (typeof spec === "string") {
      return spec;
    }
  }
  return undefined;
}

function readCatalog(yaml: string | undefined): Map<string, string> {
  const catalog = new Map<string, string>();
  if (!yaml) {
    return catalog;
  }

  let inCatalog = false;
  for (const line of yaml.split("\n")) {
    if (/^catalog:\s*$/.test(line)) {
      inCatalog = true;
      continue;
    }
    if (inCatalog && /^\S/.test(line)) {
      break;
    }
    if (!inCatalog) {
      continue;
    }
    const match = line.match(/^\s{2}(?:"([^"]+)"|'([^']+)'|([^:\s][^:]*))\s*:\s*(.+?)\s*$/);
    if (!match) {
      continue;
    }
    const name = match[1] ?? match[2] ?? match[3];
    if (name) {
      catalog.set(name, match[4]!.replace(/^["']|["']$/g, ""));
    }
  }

  return catalog;
}

function walk(
  node: IntakeNode,
  directory: string[],
  visit: (directory: string[], node: IntakeNode) => void,
) {
  visit(directory, node);
  for (const [key, child] of Object.entries(node)) {
    if (isDirectory(child)) {
      walk(child, [...directory, key], visit);
    }
  }
}

function lookup(root: IntakeNode, segments: string[]): unknown {
  let current: unknown = root;
  for (const segment of segments) {
    if (!isDirectory(current)) {
      return undefined;
    }
    current = current[segment];
  }
  return current;
}

function setNested(root: IntakeNode, segments: string[], value: string) {
  let current = root;
  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index]!;
    const child = current[segment];
    if (!isDirectory(child)) {
      const directory: IntakeNode = {};
      current[segment] = directory;
      current = directory;
      continue;
    }
    current = child;
  }
  current[segments.at(-1)!] = value;
}

function fileText(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }
  return undefined;
}

function isDirectory(value: unknown): value is IntakeNode {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
