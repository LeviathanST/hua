import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Manifest } from "../manifest-compiler.ts";
import type { ValidationError } from "../pack-store.ts";

export const DSH_VERSION = "0.4.0-rc.1";

export interface AgentSpec {
  manifest: Manifest;
  packs: { id: string; path: string }[];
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

function buildPatch(spec: AgentSpec): { patch: string; errors: ValidationError[] } {
  const { manifest, packs } = spec;
  const rel = `agents/${manifest.id}.yaml`;
  const errors: ValidationError[] = [];
  const tools = new Set(manifest.tools);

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
    if (packs.length > 0) {
      entries.push(
        [
          "- id: skill-filesystem",
          "  config:",
          "    includeDefaultRoots: false",
          "    customSkillDirs:",
          ...packs.map((p) => `      - ${q(p.path)}`),
        ].join("\n"),
      );
    } else {
      disable("skill-filesystem");
    }
  } else {
    disable("tool-skill");
    disable("skill-filesystem");
  }

  for (const id of [...disabled].sort()) {
    entries.push(`- id: ${id}\n  disabled: true`);
  }

  entries.push(
    ["- id: agent-default-model", "  config:", `    provider: ${q(provider)}`, `    model: ${q(model)}`].join("\n"),
  );

  entries.push(
    [
      "- id: system-prompt",
      "  config:",
      `    personaPrefix: ${block(manifest.prompt, "      ")}`,
      "    includeHarnessIdentity: false",
    ].join("\n"),
  );

  const modelEntry = [
    `          - id: ${q(model)}`,
    `            name: ${q(model)}`,
    "            contextWindow: 1048576",
    "            maxTokens: 131072",
  ].join("\n");
  entries.push(
    [
      "- insert:",
      `    - id: llm-pi-ai-${provider}`,
      "      name: '@deepseek-ai/dsh-llm-pi-ai/provider'",
      "      config:",
      `        provider: ${q(provider)}`,
      `        displayName: ${q(provider)}`,
      "        apiKeyEnv: OPENCODE_GO_API_KEY",
      "        api: openai-completions",
      `        baseURL: ${q(baseURL)}`,
      "        models:",
      modelEntry,
    ].join("\n"),
  );

  return { patch: "# Generated by hua. Do not edit.\n" + entries.join("\n") + "\n", errors: [] };
}

export function renderDshAgent(spec: AgentSpec): RenderResult {
  const { patch, errors } = buildPatch(spec);
  if (errors.length > 0) return { ok: false, files: [], errors };
  return { ok: true, files: [{ path: "cordis.patch.yml", content: patch }], errors: [] };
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
    const patchFile = join(temp, "cordis.patch.yml");
    writeFileSync(patchFile, rendered.files[0].content);
    const [cmd, ...baseArgs] = dshCommand();
    const proc = spawnSync(
      cmd,
      [...baseArgs, "--profile", "headless", "--patch", patchFile, "--dump-config"],
      { encoding: "utf8", timeout: 60_000, env: { ...process.env, DSH_HOME: temp }, cwd: temp },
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
  const dshHome = join(runDir, "dsh-home");
  const cwd = opts.cwd ?? join(runDir, "workspace");
  mkdirSync(dshHome, { recursive: true });
  mkdirSync(cwd, { recursive: true });

  const patchFile = join(runDir, "cordis.patch.yml");
  writeFileSync(patchFile, rendered.files[0].content);

  const [cmd, ...baseArgs] = dshCommand();
  const proc = spawnSync(
    cmd,
    [...baseArgs, "--profile", "headless", "--patch", patchFile, "--json", task],
    {
      encoding: "utf8",
      timeout: 300_000,
      cwd,
      env: { ...process.env, DSH_HOME: dshHome },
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
