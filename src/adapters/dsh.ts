import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Manifest } from "../manifest-compiler.ts";
import type { ValidationError } from "../pack-store.ts";
import { resolveDataRoot, resolveDshHome } from "../paths.ts";

export const DSH_VERSION = "0.4.0-rc.2";
export const GUARD_PATH_PLACEHOLDER = "__HUA_GUARD_PATH__";

export interface AgentSpec {
  manifest: Manifest;
  packs: { id: string; path: string }[];
  knowledge: string | null;
  generalSkillsDir: string;
  platformRoot: string;
  dataRoot: string;
}

export interface RenderedFile {
  path: string;
  content: string;
}

export interface RenderResult {
  ok: boolean;
  files: RenderedFile[];
  errors: ValidationError[];
}

export interface RunResult {
  ok: boolean;
  runId?: string;
  exitCode: number;
  finalText?: string;
  eventsFile?: string;
  usage?: { inputTokens: number; outputTokens: number } | null;
  error?: { code: string; message: string };
}

export interface RunOptions {
  cwd?: string;
  runId?: string;
}

export function effectiveModel(manifest: Manifest): string {
  const { provider, model } = resolveModel(manifest);
  return `${provider}/${model}`;
}

function dshCommand(): string[] {
  const override = process.env.HUA_DSH_BIN;
  if (override) return [override];
  const local = Bun.which("dsh");
  if (local) return [local];
  return ["npx", "-y", "@deepseek-ai/dsh"];
}

let cachedVersion: { command: string; version: string } | null = null;

export function dshVersion(): { ok: true; version: string } | { ok: false; message: string } {
  const [cmd, ...args] = dshCommand();
  const key = [cmd, ...args].join(" ");
  if (cachedVersion !== null && cachedVersion.command === key) {
    return { ok: true, version: cachedVersion.version };
  }
  const proc = spawnSync(cmd, [...args, "--version"], { encoding: "utf8", timeout: 60_000 });
  if (proc.status !== 0) {
    return { ok: false, message: (proc.stderr || proc.stdout || "dsh --version failed").trim() };
  }
  const version = (proc.stdout ?? "").trim().split(/\s+/).pop() ?? "";
  cachedVersion = { command: key, version };
  return { ok: true, version };
}

function q(value: string): string {
  return JSON.stringify(value);
}

function block(value: string, indent: string): string {
  const lines = value.replace(/\r\n/g, "\n").replace(/\n+$/, "").split("\n");
  return "|\n" + lines.map((line) => `${indent}${line}`).join("\n");
}

function resolveModel(manifest: Manifest): { provider: string; model: string; baseURL: string } {
  const defaultProvider = process.env.HUA_DSH_PROVIDER ?? "opencode-free";
  const defaultModel = process.env.HUA_DSH_MODEL ?? "iceman-contributor-free";
  const baseURL = process.env.HUA_DSH_BASE_URL ?? "https://opencode.ai/inference/go/openai/v1";
  if (manifest.model === "inherit") return { provider: defaultProvider, model: defaultModel, baseURL };
  const slash = manifest.model.indexOf("/");
  if (slash > 0) {
    return { provider: manifest.model.slice(0, slash), model: manifest.model.slice(slash + 1), baseURL };
  }
  return { provider: defaultProvider, model: manifest.model, baseURL };
}

function guardSource(spec: AgentSpec): string {
  const allowed: Record<string, "*" | string[]> = {};
  for (const entry of spec.manifest.mcps ?? []) allowed[entry.name] = entry.tools;
  return `import { isAbsolute, relative, resolve } from "node:path";

export const name = "hua-guard";
export const inject = ["tools"];

const ALLOWED_MCP = ${JSON.stringify(allowed)};

function under(target, dir) {
  const rel = relative(dir, target);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function cwdOf(ctx, exec) {
  try {
    const wd = typeof ctx.get === "function" ? ctx.get("workingDirectory") : undefined;
    if (wd && exec.agent && exec.agent.session && typeof wd.get === "function") {
      const dir = wd.get(exec.agent.session);
      if (typeof dir === "string" && dir.length > 0) return dir;
    }
  } catch {}
  return process.cwd();
}

function patchPaths(input) {
  const out = [];
  for (const line of String(input).split(/\\r?\\n/)) {
    const match = /^\\*\\*\\* (?:Add File|Update File|Delete File|Move to):\\s*(.+?)\\s*$/.exec(line);
    if (match) out.push(match[1]);
  }
  return out;
}

export function apply(ctx) {
  ctx.tools.guard((exec) => {
    const args = exec.arguments && typeof exec.arguments === "object" ? exec.arguments : {};
    const cwd = cwdOf(ctx, exec);
    const skillsDir = resolve(cwd, ".agents", "skills");
    let paths = [];
    if (exec.name === "write" || exec.name === "edit") {
      if (typeof args.file_path === "string") paths = [args.file_path];
    } else if (exec.name === "apply_patch") {
      if (typeof args.input === "string") paths = patchPaths(args.input);
    }
    for (const path of paths) {
      if (under(resolve(cwd, path), skillsDir)) {
        return { reason: "Project skill files are read-only; use mcp__hua__draft_write and wait for human approval." };
      }
    }
    if (typeof exec.name === "string" && exec.name.startsWith("mcp__")) {
      for (const [server, allowed] of Object.entries(ALLOWED_MCP)) {
        if (allowed === "*") continue;
        const prefix = \`mcp__\${server}__\`;
        if (exec.name.startsWith(prefix)) {
          const raw = exec.name.slice(prefix.length);
          if (!allowed.includes(raw)) {
            return { reason: \`MCP tool \${exec.name} is not allowed for this agent.\` };
          }
        }
      }
    }
    return undefined;
  });
}
`;
}

function buildPatch(spec: AgentSpec): { patch: string; errors: ValidationError[] } {
  const { manifest, packs } = spec;
  const rel = `agents/${manifest.id}.yaml`;
  const errors: ValidationError[] = [];
  const tools = new Set(manifest.tools);
  const mcps = manifest.mcps ?? [];
  const platformRoot = spec.platformRoot ?? process.cwd();
  const dataRoot = spec.dataRoot ?? resolveDataRoot();
  const generalSkillsDir = spec.generalSkillsDir ?? join(platformRoot, "skills", "general");

  if (manifest.context === "session") {
    errors.push({ path: rel, field: "context", message: "CONTEXT_UNSUPPORTED: session context is not supported in MS-1" });
  }

  const hasGlob = tools.has("glob");
  const hasGrep = tools.has("grep");
  if (hasGlob !== hasGrep) {
    errors.push({ path: rel, field: "tools", message: "TOOL_GROUP_LEAK: glob and grep share one plugin in DSH; allow both or neither" });
  }

  if (errors.length > 0) return { patch: "", errors };

  const { provider, model, baseURL } = resolveModel(manifest);
  const entries: string[] = [];
  const insertRows: string[] = [];
  const disabled = new Set<string>();

  const disable = (id: string) => disabled.add(id);

  disable("agent-instructions");
  disable("upstream-skills");
  disable("skill-office");
  disable("official-plugins");
  disable("personalized-pages");
  disable("tool-ask-user");
  disable("tool-plugin-manager");
  disable("tool-jobs");
  disable("tool-todo");
  disable("tool-goal");
  disable("tool-workflow");
  disable("tool-subagent-fork");
  disable("tool-subagent-control");
  disable("tool-agent-team");

  if (!tools.has("subagent")) disable("tool-subagent");

  if (tools.has("shell")) {
    if (process.platform === "win32") disable("tool-bash");
    else disable("tool-pwsh");
  } else {
    disable("tool-bash");
    disable("tool-pwsh");
  }

  const read = tools.has("read");
  const edit = tools.has("edit");
  if (read || edit) {
    entries.push(
      [
        "- id: tool-fs",
        "  config:",
        `    read: ${read}`,
        "    readImage: false",
        `    write: ${edit}`,
        `    edit: ${edit}`,
        "    applyPatch: false",
      ].join("\n"),
    );
  } else {
    disable("tool-fs");
  }

  if (hasGlob && hasGrep) {
    // keep defaults: glob and grep registered by one plugin
  } else {
    disable("tool-fs-search");
  }

  const webFetch = tools.has("webfetch");
  const webSearch = tools.has("websearch");
  if (webFetch || webSearch) {
    entries.push(
      ["- id: tool-web", "  config:", `    fetch: ${webFetch}`, `    search: ${webSearch}`].join("\n"),
    );
  } else {
    disable("tool-web");
  }

  if (tools.has("skill")) {
    const emptyDir = join(platformRoot, ".hua-empty-skill-root");
    const skillRoots = [...packs.map((p) => p.path), generalSkillsDir];
    entries.push(
      [
        "- id: skill-filesystem",
        "  config:",
        "    includeDefaultRoots: true",
        `    dshHome: ${q(emptyDir)}`,
        `    agentsHome: ${q(emptyDir)}`,
        `    bundledSkillDir: ${q(emptyDir)}`,
        "    customSkillDirs:",
        ...skillRoots.map((root) => `      - ${q(root)}`),
      ].join("\n"),
    );
    insertRows.push(
      [
        "- id: mcp-hua",
        "  name: '@deepseek-ai/dsh-mcp-client'",
        "  config:",
        "    serverName: hua",
        "    transport: stdio",
        `    command: ${q(process.execPath)}`,
        "    args:",
        `      - ${q(join(platformRoot, "src", "cli.ts"))}`,
        "      - mcp",
        "      - serve",
        "    env:",
        `      HUA_ROOT: ${q(platformRoot)}`,
        `      HUA_DATA_HOME: ${q(dataRoot)}`,
        `      HUA_AGENT_ID: ${q(manifest.id)}`,
      ].join("\n"),
    );
  } else {
    disable("tool-skill");
    disable("skill-filesystem");
  }

  for (const id of [...disabled].sort()) {
    entries.push(`- id: ${id}\n  disabled: true`);
  }

  entries.push(["- id: credentials", "  disabled: false"].join("\n"));

  entries.push(
    ["- id: agent-default-model", "  config:", `    provider: ${q(provider)}`, `    model: ${q(model)}`].join("\n"),
  );

  const knowledgeRaw = spec.knowledge ?? null;
  const knowledge = knowledgeRaw !== null && knowledgeRaw.trim().length > 0 ? knowledgeRaw.replace(/\r\n/g, "\n").trimEnd() : null;
  const personaText = knowledge !== null ? `${knowledge}\n\n${manifest.prompt}` : manifest.prompt;
  entries.push(
    [
      "- id: system-prompt",
      "  config:",
      `    personaPrefix: ${block(personaText, "      ")}`,
      "    includeHarnessIdentity: false",
    ].join("\n"),
  );

  entries.push(
    [
      "- id: sandbox-policy",
      "  config:",
      "    mode: workspace-write",
      "    additionalWritableRoots: []",
    ].join("\n"),
  );

  const allMcpToolsKnown = mcps.every((entry) => entry.tools !== "*");
  if (allMcpToolsKnown) {
    const allowedTools = new Set<string>();
    if (read) allowedTools.add("read");
    if (edit) {
      allowedTools.add("write");
      allowedTools.add("edit");
    }
    if (hasGlob && hasGrep) {
      allowedTools.add("glob");
      allowedTools.add("grep");
    }
    if (tools.has("shell")) allowedTools.add(process.platform === "win32" ? "pwsh" : "bash");
    if (tools.has("skill")) {
      allowedTools.add("skill");
      allowedTools.add("mcp__hua__draft_write");
      allowedTools.add("mcp__hua__draft_list");
      allowedTools.add("mcp__hua__draft_withdraw");
    }
    if (tools.has("subagent")) {
      allowedTools.add("subagent");
      allowedTools.add("list_subagent_models");
    }
    if (tools.has("webfetch")) allowedTools.add("web_fetch");
    if (tools.has("websearch")) allowedTools.add("web_search");
    for (const entry of mcps) {
      if (Array.isArray(entry.tools)) {
        for (const raw of entry.tools) allowedTools.add(`mcp__${entry.name}__${raw}`);
      }
    }
    entries.push(
      [
        "- id: tool-registry-native",
        "  config:",
        `    allow: ${JSON.stringify([...allowedTools].sort())}`,
      ].join("\n"),
    );
  }

  for (const entry of mcps) {
    const row = [
      `- id: mcp-${entry.name}`,
      "  name: '@deepseek-ai/dsh-mcp-client'",
      "  config:",
      `    serverName: ${q(entry.name)}`,
      `    transport: ${entry.transport}`,
    ];
    if (entry.transport === "stdio") {
      row.push(`    command: ${q(entry.command ?? "")}`);
      row.push(`    args: ${entry.args && entry.args.length > 0 ? JSON.stringify(entry.args) : "[]"}`);
      if (entry.env && Object.keys(entry.env).length > 0) row.push(`    env: ${JSON.stringify(entry.env)}`);
      if (entry.cwd !== undefined) row.push(`    cwd: ${q(entry.cwd)}`);
    } else {
      row.push(`    url: ${q(entry.url ?? "")}`);
      if (entry.headers && Object.keys(entry.headers).length > 0) row.push(`    headers: ${JSON.stringify(entry.headers)}`);
    }
    insertRows.push(row.join("\n"));
  }

  insertRows.push(
    [
      "- id: hua-guard",
      `  name: ${GUARD_PATH_PLACEHOLDER}`,
    ].join("\n"),
  );

  const modelEntry = [
    `          - id: ${q(model)}`,
    `            name: ${q(model)}`,
    "            contextWindow: 1048576",
    "            maxTokens: 131072",
  ].join("\n");
  insertRows.unshift(
    [
      `- id: llm-pi-ai-${provider}`,
      "  name: '@deepseek-ai/dsh-llm-pi-ai/provider'",
      "  config:",
      `    provider: ${q(provider)}`,
      `    displayName: ${q(provider)}`,
      "    apiKeyEnv: OPENCODE_GO_API_KEY",
      "    api: openai-completions",
      `    baseURL: ${q(baseURL)}`,
      "    models:",
      modelEntry,
    ].join("\n"),
  );

  const insertBlock = insertRows
    .map((row) => row.split("\n").map((line) => `    ${line}`).join("\n"))
    .join("\n");
  entries.push(`- insert:\n${insertBlock}`);

  return { patch: "# Generated by hua. Do not edit.\n" + entries.join("\n") + "\n", errors: [] };
}

export function materializeRenderedFiles(files: RenderedFile[], guardAbsPath: string): RenderedFile[] {
  return files.map((file) => ({
    ...file,
    content: file.content.split(GUARD_PATH_PLACEHOLDER).join(q(guardAbsPath)),
  }));
}

export function renderDshAgent(spec: AgentSpec): RenderResult {
  const { patch, errors } = buildPatch(spec);
  if (errors.length > 0) return { ok: false, files: [], errors };
  return {
    ok: true,
    files: [
      { path: "cordis.patch.yml", content: patch },
      { path: "hua-guard.mjs", content: guardSource(spec) },
    ],
    errors: [],
  };
}

export function validateDshAgent(spec: AgentSpec): { ok: boolean; errors: ValidationError[] } {
  const rendered = renderDshAgent(spec);
  if (!rendered.ok) return { ok: false, errors: rendered.errors };

  const version = dshVersion();
  if (!version.ok) {
    return { ok: false, errors: [{ path: "adapter:dsh", field: null, message: `DSH_VERSION_CHECK_FAILED: ${version.message}` }] };
  }
  if (version.version !== DSH_VERSION) {
    return {
      ok: false,
      errors: [
        {
          path: "adapter:dsh",
          field: null,
          message: `DSH_VERSION_MISMATCH: expected ${DSH_VERSION}, got ${version.version}`,
        },
      ],
    };
  }

  const temp = mkdtempSync(join(tmpdir(), "hua-dsh-check-"));
  try {
    const files = materializeRenderedFiles(rendered.files, join(temp, "hua-guard.mjs"));
    for (const file of files) {
      const dest = join(temp, file.path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, file.content);
    }
    const patchFile = join(temp, "cordis.patch.yml");
    const [cmd, ...baseArgs] = dshCommand();
    const proc = spawnSync(
      cmd,
      [...baseArgs, "--profile", "headless", "--patch", patchFile, "--dump-config"],
      { encoding: "utf8", timeout: 60_000, env: { ...process.env, DSH_HOME: resolveDshHome() }, cwd: temp },
    );
    if (proc.status !== 0) {
      const message = (proc.stderr || proc.stdout || "dsh --dump-config failed").trim().split("\n").slice(-3).join("\n");
      return { ok: false, errors: [{ path: "adapter:dsh", field: null, message: `DSH_DUMP_FAILED: ${message}` }] };
    }
    return { ok: true, errors: [] };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function newRunId(): string {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  return `run-${stamp}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseEvents(raw: string): {
  finalText: string;
  usage: { inputTokens: number; outputTokens: number } | null;
  error?: { code: string; message: string };
} {
  let finalText = "";
  let inputTokens = 0;
  let outputTokens = 0;
  let sawUsage = false;
  let error: { code: string; message: string } | undefined;
  for (const line of raw.split("\n")) {
    if (!line.trim().startsWith("{")) continue;
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === "status" && event.phase === "step_end" && event.usage && typeof event.usage === "object") {
      const u = event.usage as Record<string, unknown>;
      if (typeof u.inputTokens === "number" && typeof u.outputTokens === "number") {
        inputTokens += u.inputTokens + (typeof u.cacheReadTokens === "number" ? u.cacheReadTokens : 0);
        outputTokens += u.outputTokens;
        sawUsage = true;
      }
    }
    if (event.type === "final") {
      if (typeof event.text === "string") finalText = event.text;
      const reason = event.reason as Record<string, unknown> | undefined;
      if (reason && reason.kind === "error") {
        const err = (reason.error ?? {}) as Record<string, unknown>;
        const message = typeof err.message === "string" ? err.message : "dsh run failed";
        const code = typeof err.code === "string" ? err.code : "DSH_RUN_FAILED";
        error = { code, message };
      }
    }
  }
  return { finalText, usage: sawUsage ? { inputTokens, outputTokens } : null, error };
}

export function runDshTask(root: string, spec: AgentSpec, task: string, opts: RunOptions = {}): RunResult {
  const rendered = renderDshAgent(spec);
  if (!rendered.ok) {
    return { ok: false, exitCode: 1, error: { code: "RENDER_FAILED", message: rendered.errors[0]?.message ?? "render failed" } };
  }
  const validation = validateDshAgent(spec);
  if (!validation.ok) {
    const message = validation.errors[0]?.message ?? "validate failed";
    const code = message.startsWith("DSH_VERSION_MISMATCH") ? "DSH_VERSION_MISMATCH" : "DSH_VALIDATE_FAILED";
    return { ok: false, exitCode: 1, error: { code, message } };
  }

  const runId = opts.runId ?? newRunId();
  const runDir = join(root, "runs", runId);
  const cwd = opts.cwd ?? join(runDir, "workspace");
  mkdirSync(runDir, { recursive: true });
  mkdirSync(cwd, { recursive: true });

  const files = materializeRenderedFiles(rendered.files, join(runDir, "hua-guard.mjs"));
  for (const file of files) {
    const dest = join(runDir, file.path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, file.content);
  }
  const patchFile = join(runDir, "cordis.patch.yml");

  const [cmd, ...baseArgs] = dshCommand();
  const proc = spawnSync(
    cmd,
    [...baseArgs, "--profile", "headless", "--patch", patchFile, "--json", task],
    {
      encoding: "utf8",
      timeout: 300_000,
      cwd,
      env: { ...process.env, DSH_HOME: resolveDshHome() },
    },
  );

  const raw = proc.stdout ?? "";
  const eventsFile = join("runs", runId, "events.jsonl");
  writeFileSync(join(runDir, "events.jsonl"), raw);

  const parsed = parseEvents(raw);
  const exitCode = proc.status ?? 1;
  const stderr = proc.stderr ?? "";
  let error = parsed.error;
  if (!error && exitCode !== 0) {
    if (stderr.includes("MISSING_CREDENTIAL")) error = { code: "MISSING_CREDENTIAL", message: stderr.trim() };
    else error = { code: "DSH_RUN_FAILED", message: (stderr || "dsh exited non-zero").trim().split("\n").slice(-3).join("\n") };
  }

  return {
    ok: exitCode === 0 && !error,
    runId,
    exitCode,
    finalText: parsed.finalText,
    eventsFile,
    usage: parsed.usage,
    ...(error ? { error } : {}),
  };
}
