import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DSH_VERSION, effectiveModel, runDshTask, type AgentSpec, type RunResult } from "./adapters/dsh.ts";
import { loadManifest, validateAgent, type Manifest } from "./manifest-compiler.ts";
import { contentHash, type ValidationError } from "./pack-store.ts";

export interface Task {
  id: string;
  role?: "BA" | "BE" | "FE";
  prompt: string;
  fixture: string;
  checks: { id: string; command: string }[];
}

export interface Suite {
  id: string;
  tasks: string[];
  arms: { id: string; agent: string }[];
  repeats: number;
}

export interface CheckResult {
  id: string;
  passed: boolean;
  exitCode: number | null;
  output: string;
}

export interface RunRecord {
  runId: string;
  taskId: string;
  arm: string;
  agentId: string;
  model: string;
  packVersions: { id: string; content_hash: string }[];
  harnessVersion: string;
  exitCode: number;
  durationMs: number;
  usage: { inputTokens: number; outputTokens: number } | null;
  checks: CheckResult[];
  error: { code: string; message: string } | null;
}

export interface RunSuiteResult {
  ok: boolean;
  reportPath: string | null;
  results: RunRecord[];
  errors: ValidationError[];
}

function parseYamlFile(path: string): { ok: true; data: Record<string, unknown> } | { ok: false; message: string } {
  let raw: unknown;
  try {
    raw = Bun.YAML.parse(readFileSync(path, "utf8"));
  } catch (error) {
    return { ok: false, message: `YAML is invalid: ${String(error)}` };
  }
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, message: "must be a mapping" };
  }
  return { ok: true, data: raw as Record<string, unknown> };
}

function loadTask(root: string, id: string): { ok: true; task: Task } | { ok: false; errors: ValidationError[] } {
  const rel = `evals/tasks/${id}.yaml`;
  const file = join(root, rel);
  if (!existsSync(file)) return { ok: false, errors: [{ path: rel, field: null, message: `task ${id} not found` }] };
  const parsed = parseYamlFile(file);
  if (!parsed.ok) return { ok: false, errors: [{ path: rel, field: null, message: parsed.message }] };
  const data = parsed.data;
  const errors: ValidationError[] = [];

  if (data.id !== id) errors.push({ path: rel, field: "id", message: `id must equal file name ${id}` });
  if (data.role !== undefined && !["BA", "BE", "FE"].includes(String(data.role))) {
    errors.push({ path: rel, field: "role", message: "role must be BA, BE, or FE" });
  }
  if (typeof data.prompt !== "string" || data.prompt.trim().length === 0) {
    errors.push({ path: rel, field: "prompt", message: "prompt must be non-empty" });
  }
  if (typeof data.fixture !== "string" || data.fixture.length === 0) {
    errors.push({ path: rel, field: "fixture", message: "fixture is required" });
  } else {
    const fixture = join(root, data.fixture);
    if (!existsSync(fixture) || !statSync(fixture).isDirectory()) {
      errors.push({ path: rel, field: "fixture", message: `fixture directory not found: ${data.fixture}` });
    }
  }

  const checks: { id: string; command: string }[] = [];
  if (!Array.isArray(data.checks) || data.checks.length === 0) {
    errors.push({ path: rel, field: "checks", message: "checks must be a non-empty array" });
  } else {
    const seen = new Set<string>();
    for (const raw of data.checks) {
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        errors.push({ path: rel, field: "checks", message: "check must be a mapping" });
        continue;
      }
      const c = raw as Record<string, unknown>;
      if (typeof c.id !== "string" || c.id.length === 0) {
        errors.push({ path: rel, field: "checks", message: "check id is required" });
      } else if (seen.has(c.id)) {
        errors.push({ path: rel, field: "checks", message: `duplicate check id ${c.id}` });
      } else {
        seen.add(c.id);
      }
      if (typeof c.command !== "string" || c.command.length === 0) {
        errors.push({ path: rel, field: "checks", message: `check ${String(c.id)} needs a command` });
      }
      if (typeof c.id === "string" && typeof c.command === "string") {
        checks.push({ id: c.id, command: c.command });
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    task: {
      id,
      role: data.role as Task["role"],
      prompt: data.prompt as string,
      fixture: data.fixture as string,
      checks,
    },
  };
}

function loadSuite(root: string, suiteId: string): { ok: true; suite: Suite } | { ok: false; errors: ValidationError[] } {
  const rel = `evals/suites/${suiteId}.yaml`;
  const file = join(root, rel);
  if (!existsSync(file)) return { ok: false, errors: [{ path: rel, field: null, message: `suite ${suiteId} not found` }] };
  const parsed = parseYamlFile(file);
  if (!parsed.ok) return { ok: false, errors: [{ path: rel, field: null, message: parsed.message }] };
  const data = parsed.data;
  const errors: ValidationError[] = [];

  if (data.id !== suiteId) errors.push({ path: rel, field: "id", message: `id must equal file name ${suiteId}` });
  if (!Array.isArray(data.tasks) || data.tasks.length === 0 || data.tasks.some((t) => typeof t !== "string")) {
    errors.push({ path: rel, field: "tasks", message: "tasks must be a non-empty array of task ids" });
  }
  if (!Array.isArray(data.arms) || data.arms.length === 0) {
    errors.push({ path: rel, field: "arms", message: "arms must be a non-empty array" });
  }

  const arms: { id: string; agent: string }[] = [];
  if (Array.isArray(data.arms)) {
    const armIds = new Set<string>();
    for (const raw of data.arms) {
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        errors.push({ path: rel, field: "arms", message: "arm must be a mapping" });
        continue;
      }
      const a = raw as Record<string, unknown>;
      if (typeof a.id !== "string" || a.id.length === 0 || typeof a.agent !== "string" || a.agent.length === 0) {
        errors.push({ path: rel, field: "arms", message: "arm needs id and agent" });
        continue;
      }
      if (armIds.has(a.id)) {
        errors.push({ path: rel, field: "arms", message: `duplicate arm id ${a.id}` });
        continue;
      }
      armIds.add(a.id);
      arms.push({ id: a.id, agent: a.agent });
    }
  }

  let repeats = 1;
  if (data.repeats !== undefined) {
    if (typeof data.repeats !== "number" || !Number.isInteger(data.repeats) || data.repeats < 1) {
      errors.push({ path: rel, field: "repeats", message: "repeats must be a positive integer" });
    } else {
      repeats = data.repeats;
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, suite: { id: suiteId, tasks: data.tasks as string[], arms, repeats } };
}

function tokenCount(record: RunRecord): number | null {
  if (!record.usage) return null;
  return record.usage.inputTokens + record.usage.outputTokens;
}

function runPassed(record: RunRecord, task: Task): boolean {
  return !record.error && record.checks.length === task.checks.length && record.checks.every((c) => c.passed);
}

function summarize(records: RunRecord[], tasksById: Map<string, Task>, repeats: number) {
  const passes = records.filter((r) => runPassed(r, tasksById.get(r.taskId)!));
  const tokens = records.map(tokenCount);
  const passedTokens = passes.map(tokenCount).filter((t): t is number => t !== null);
  const passRate = records.length > 0 ? passes.length / records.length : null;
  const tokensOnPassed = passedTokens.length === passes.length
    ? passedTokens.reduce((a, b) => a + b, 0)
    : null;
  let passVariance: number | null = null;
  if (repeats > 1 && records.length > 0) {
    const values = records.map((r) => (runPassed(r, tasksById.get(r.taskId)!) ? 1 : 0));
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    passVariance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
  }
  return {
    runs: records.length,
    passes: passes.length,
    passRate,
    tokens: tokens.some((t) => t !== null) ? tokens.reduce<number>((a, b) => a + (b ?? 0), 0) : null,
    tokensOnPassed,
    tokensPerPassedTask: passes.length > 0 && passedTokens.length === passes.length
      ? passedTokens.reduce((a, b) => a + b, 0) / passes.length
      : null,
    passVariance,
  };
}

function newRunId(): string {
  return `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function runSuite(root: string, suiteId: string): RunSuiteResult {
  const suiteFile = join(root, "evals", "suites", `${suiteId}.yaml`);
  if (existsSync(suiteFile)) {
    const probe = parseYamlFile(suiteFile);
    if (probe.ok && typeof probe.data.workflow === "string") {
      return runWorkflowSuite(root, suiteId);
    }
  }

  const errors: ValidationError[] = [];
  const loadedSuite = loadSuite(root, suiteId);
  if (!loadedSuite.ok) return { ok: false, reportPath: null, results: [], errors: loadedSuite.errors };
  const suite = loadedSuite.suite;

  const tasks = new Map<string, Task>();
  for (const taskId of suite.tasks) {
    const loaded = loadTask(root, taskId);
    if (!loaded.ok) errors.push(...loaded.errors);
    else tasks.set(taskId, loaded.task);
  }

  const armManifests = new Map<string, Manifest>();
  for (const arm of suite.arms) {
    if (arm.agent === "" || !existsSync(join(root, "agents", `${arm.agent}.yaml`))) {
      errors.push({ path: `evals/suites/${suiteId}.yaml`, field: "arms", message: `agent ${arm.agent} not found` });
      continue;
    }
    const validated = validateAgent(root, arm.agent);
    if (!validated.ok) {
      errors.push({ path: `evals/suites/${suiteId}.yaml`, field: "arms", message: `agent ${arm.agent} invalid` });
      continue;
    }
    const loaded = loadManifest(root, arm.agent);
    if (loaded.ok) armManifests.set(arm.id, loaded.manifest);
  }

  if (armManifests.size === suite.arms.length) {
    const models = new Set([...armManifests.values()].map(effectiveModel));
    if (models.size > 1) {
      errors.push({ path: `evals/suites/${suiteId}.yaml`, field: "arms", message: "arms resolve to different models" });
    }
  }

  if (errors.length > 0) return { ok: false, reportPath: null, results: [], errors };

  const harnessVersion = DSH_VERSION;
  const results: RunRecord[] = [];

  for (const taskId of suite.tasks) {
    const task = tasks.get(taskId)!;
    for (const arm of suite.arms) {
      const manifest = armManifests.get(arm.id)!;
      const packVersions = manifest.packs.map((packId) => ({
        id: packId,
        content_hash: contentHash(join(root, "packs", packId)),
      }));
      const spec: AgentSpec = {
        manifest,
        packs: manifest.packs.map((packId) => ({ id: packId, path: join(root, "packs", packId) })),
      };

      for (let repeat = 0; repeat < suite.repeats; repeat++) {
        const runId = newRunId();
        const runDir = join(root, "runs", runId);
        const workspace = join(runDir, "workspace");
        mkdirSync(workspace, { recursive: true });
        cpSync(join(root, task.fixture), workspace, { recursive: true });

        const started = Date.now();
        let res: RunResult;
        try {
          res = runDshTask(root, spec, task.prompt, { cwd: workspace, runId });
        } catch (error) {
          res = { ok: false, exitCode: 1, error: { code: "RUNNER_ERROR", message: String(error) } };
        }
        const durationMs = Date.now() - started;

        let checks: CheckResult[] = [];
        let error = res.ok ? null : (res.error ?? { code: "RUN_FAILED", message: "agent run failed" });

        if (res.ok) {
          for (const check of task.checks) {
            const proc = spawnSync("/bin/sh", ["-c", check.command], { cwd: workspace, encoding: "utf8" });
            const exitCode = proc.status ?? 1;
            const output = `${proc.stdout ?? ""}${proc.stderr ?? ""}`.trim();
            const passed = exitCode === 0;
            checks.push({ id: check.id, passed, exitCode, output });
            if (!passed && error === null) {
              error = null;
            }
          }
        }

        const record: RunRecord = {
          runId,
          taskId,
          arm: arm.id,
          agentId: arm.agent,
          model: effectiveModel(manifest),
          packVersions,
          harnessVersion,
          exitCode: res.exitCode,
          durationMs,
          usage: res.usage ?? null,
          checks,
          error,
        };
        writeFileSync(join(runDir, "run.json"), JSON.stringify(record, null, 2) + "\n");
        results.push(record);
      }
    }
  }

  const tasksReport = [...tasks.values()].map((task) => {
    const armEntries: Record<string, ReturnType<typeof summarize>> = {};
    for (const arm of suite.arms) {
      const records = results.filter((r) => r.taskId === task.id && r.arm === arm.id);
      armEntries[arm.id] = summarize(records, new Map([[task.id, task]]), suite.repeats);
    }
    return { taskId: task.id, arms: armEntries };
  });

  const armTotals: Record<string, ReturnType<typeof summarize>> = {};
  for (const arm of suite.arms) {
    const records = results.filter((r) => r.arm === arm.id);
    armTotals[arm.id] = summarize(records, tasks, suite.repeats);
  }

  const runGroupId = `eval-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const reportDir = join(root, "out", "evals", suiteId);
  mkdirSync(reportDir, { recursive: true });
  const reportPath = `out/evals/${suiteId}/${runGroupId}.json`;
  writeFileSync(
    join(root, reportPath),
    JSON.stringify({ suiteId, runGroupId, tasks: tasksReport, arms: armTotals }, null, 2) + "\n",
  );

  return { ok: true, reportPath, results, errors: [] };
}

export interface WorkflowStep {
  id: string;
  role: "ba" | "be" | "fe";
  prompt: string;
}

export interface Workflow {
  id: string;
  fixture: string;
  steps: WorkflowStep[];
  checks: { id: string; command: string }[];
}

export interface WorkflowSuite {
  id: string;
  workflow: string;
  arms: { id: string; agents: { ba: string; be: string; fe: string } }[];
  repeats: number;
}

export interface StepRecord {
  runId: string;
  stepId: string;
  role: "ba" | "be" | "fe";
  agentId: string;
  model: string;
  packVersions: { id: string; content_hash: string }[];
  harnessVersion: string;
  exitCode: number;
  durationMs: number;
  usage: { inputTokens: number; outputTokens: number } | null;
  error: { code: string; message: string } | null;
}

function validateCheckList(rel: string, raw: unknown): { checks: { id: string; command: string }[]; errors: ValidationError[] } {
  const errors: ValidationError[] = [];
  const checks: { id: string; command: string }[] = [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return { checks, errors: [{ path: rel, field: "checks", message: "checks must be a non-empty array" }] };
  }
  const seen = new Set<string>();
  for (const item of raw) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) {
      errors.push({ path: rel, field: "checks", message: "check must be a mapping" });
      continue;
    }
    const c = item as Record<string, unknown>;
    if (typeof c.id !== "string" || c.id.length === 0) {
      errors.push({ path: rel, field: "checks", message: "check id is required" });
    } else if (seen.has(c.id)) {
      errors.push({ path: rel, field: "checks", message: `duplicate check id ${c.id}` });
    } else {
      seen.add(c.id);
    }
    if (typeof c.command !== "string" || c.command.length === 0) {
      errors.push({ path: rel, field: "checks", message: `check ${String(c.id)} needs a command` });
    }
    if (typeof c.id === "string" && typeof c.command === "string") checks.push({ id: c.id, command: c.command });
  }
  return { checks, errors };
}

function loadWorkflow(root: string, id: string): { ok: true; workflow: Workflow } | { ok: false; errors: ValidationError[] } {
  const rel = `evals/workflows/${id}.yaml`;
  const file = join(root, rel);
  if (!existsSync(file)) return { ok: false, errors: [{ path: rel, field: null, message: `workflow ${id} not found` }] };
  const parsed = parseYamlFile(file);
  if (!parsed.ok) return { ok: false, errors: [{ path: rel, field: null, message: parsed.message }] };
  const data = parsed.data;
  const errors: ValidationError[] = [];
  if (data.id !== id) errors.push({ path: rel, field: "id", message: `id must equal file name ${id}` });
  if (typeof data.fixture !== "string" || data.fixture.length === 0) {
    errors.push({ path: rel, field: "fixture", message: "fixture is required" });
  } else {
    const fixture = join(root, data.fixture);
    if (!existsSync(fixture) || !statSync(fixture).isDirectory()) {
      errors.push({ path: rel, field: "fixture", message: `fixture directory not found: ${data.fixture}` });
    }
  }
  const steps: WorkflowStep[] = [];
  if (!Array.isArray(data.steps) || data.steps.length === 0) {
    errors.push({ path: rel, field: "steps", message: "steps must be a non-empty array" });
  } else {
    const seen = new Set<string>();
    for (const raw of data.steps) {
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        errors.push({ path: rel, field: "steps", message: "step must be a mapping" });
        continue;
      }
      const s = raw as Record<string, unknown>;
      if (typeof s.id !== "string" || s.id.length === 0 || seen.has(s.id)) {
        errors.push({ path: rel, field: "steps", message: "step needs unique id" });
      } else seen.add(s.id);
      if (s.role !== "ba" && s.role !== "be" && s.role !== "fe") {
        errors.push({ path: rel, field: "steps", message: `step ${String(s.id)} role must be ba, be, or fe` });
      }
      if (typeof s.prompt !== "string" || s.prompt.trim().length === 0) {
        errors.push({ path: rel, field: "steps", message: `step ${String(s.id)} prompt must be non-empty` });
      }
      if (typeof s.id === "string" && (s.role === "ba" || s.role === "be" || s.role === "fe") && typeof s.prompt === "string") {
        steps.push({ id: s.id, role: s.role, prompt: s.prompt });
      }
    }
  }
  const checkRes = validateCheckList(rel, data.checks);
  errors.push(...checkRes.errors);
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, workflow: { id, fixture: data.fixture as string, steps, checks: checkRes.checks } };
}

function loadWorkflowSuite(root: string, suiteId: string): { ok: true; suite: WorkflowSuite } | { ok: false; errors: ValidationError[] } {
  const rel = `evals/suites/${suiteId}.yaml`;
  const file = join(root, rel);
  const parsed = parseYamlFile(file);
  if (!parsed.ok) return { ok: false, errors: [{ path: rel, field: null, message: parsed.message }] };
  const data = parsed.data;
  const errors: ValidationError[] = [];
  if (data.id !== suiteId) errors.push({ path: rel, field: "id", message: `id must equal file name ${suiteId}` });
  if (typeof data.workflow !== "string" || data.workflow.length === 0) {
    errors.push({ path: rel, field: "workflow", message: "workflow id is required" });
  }
  const arms: WorkflowSuite["arms"] = [];
  if (!Array.isArray(data.arms) || data.arms.length === 0) {
    errors.push({ path: rel, field: "arms", message: "arms must be a non-empty array" });
  } else {
    const armIds = new Set<string>();
    for (const raw of data.arms) {
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        errors.push({ path: rel, field: "arms", message: "arm must be a mapping" });
        continue;
      }
      const a = raw as Record<string, unknown>;
      if (typeof a.id !== "string" || a.id.length === 0 || armIds.has(a.id)) {
        errors.push({ path: rel, field: "arms", message: "arm needs unique id" });
        continue;
      }
      armIds.add(a.id);
      const agents = a.agents as Record<string, unknown> | undefined;
      if (!agents || typeof agents !== "object" || Array.isArray(agents)) {
        errors.push({ path: rel, field: "arms", message: `arm ${a.id} needs agents` });
        continue;
      }
      const roles = ["ba", "be", "fe"] as const;
      const badRole = roles.find((r) => typeof agents[r] !== "string" || (agents[r] as string).length === 0);
      if (badRole) {
        errors.push({ path: rel, field: "arms", message: `arm ${a.id} missing agent for role ${badRole}` });
        continue;
      }
      arms.push({
        id: a.id,
        agents: { ba: agents.ba as string, be: agents.be as string, fe: agents.fe as string },
      });
    }
  }
  let repeats = 1;
  if (data.repeats !== undefined) {
    if (typeof data.repeats !== "number" || !Number.isInteger(data.repeats) || data.repeats < 1) {
      errors.push({ path: rel, field: "repeats", message: "repeats must be a positive integer" });
    } else repeats = data.repeats;
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, suite: { id: suiteId, workflow: data.workflow as string, arms, repeats } };
}

export function runWorkflowSuite(root: string, suiteId: string): RunSuiteResult {
  const errors: ValidationError[] = [];
  const loadedSuite = loadWorkflowSuite(root, suiteId);
  if (!loadedSuite.ok) return { ok: false, reportPath: null, results: [], errors: loadedSuite.errors };
  const suite = loadedSuite.suite;
  const loadedWorkflow = loadWorkflow(root, suite.workflow);
  if (!loadedWorkflow.ok) return { ok: false, reportPath: null, results: [], errors: loadedWorkflow.errors };
  const workflow = loadedWorkflow.workflow;

  const manifests = new Map<string, Manifest>();
  for (const arm of suite.arms) {
    for (const role of ["ba", "be", "fe"] as const) {
      const agentId = arm.agents[role];
      if (!existsSync(join(root, "agents", `${agentId}.yaml`))) {
        errors.push({ path: `evals/suites/${suiteId}.yaml`, field: "arms", message: `agent ${agentId} not found` });
        continue;
      }
      const validated = validateAgent(root, agentId);
      if (!validated.ok) {
        errors.push({ path: `evals/suites/${suiteId}.yaml`, field: "arms", message: `agent ${agentId} invalid` });
        continue;
      }
      const loaded = loadManifest(root, agentId);
      if (loaded.ok) manifests.set(agentId, loaded.manifest);
    }
  }
  if (manifests.size > 0) {
    const models = new Set([...manifests.values()].map(effectiveModel));
    if (models.size > 1) {
      errors.push({ path: `evals/suites/${suiteId}.yaml`, field: "arms", message: "agents resolve to different models" });
    }
  }
  if (errors.length > 0) return { ok: false, reportPath: null, results: [], errors };

  const armReports: Record<string, unknown> = {};
  for (const arm of suite.arms) {
    const runs: unknown[] = [];
    let passes = 0;
    let totalTokens = 0;
    let totalDurationMs = 0;
    for (let repeat = 0; repeat < suite.repeats; repeat++) {
      const wfDir = join(root, "runs", `wf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      const workspace = join(wfDir, "workspace");
      mkdirSync(workspace, { recursive: true });
      cpSync(join(root, workflow.fixture), workspace, { recursive: true });

      const stepRecords: StepRecord[] = [];
      let chainError: { code: string; message: string } | null = null;
      for (const step of workflow.steps) {
        const agentId = arm.agents[step.role];
        const manifest = manifests.get(agentId)!;
        const packVersions = manifest.packs.map((packId) => ({
          id: packId,
          content_hash: contentHash(join(root, "packs", packId)),
        }));
        const spec: AgentSpec = {
          manifest,
          packs: manifest.packs.map((packId) => ({ id: packId, path: join(root, "packs", packId) })),
        };
        const runId = newRunId();
        const started = Date.now();
        let res: RunResult;
        try {
          res = runDshTask(root, spec, step.prompt, { cwd: workspace, runId });
        } catch (error) {
          res = { ok: false, exitCode: 1, error: { code: "RUNNER_ERROR", message: String(error) } };
        }
        const durationMs = Date.now() - started;
        const error = res.ok ? null : (res.error ?? { code: "RUN_FAILED", message: "agent run failed" });
        const record: StepRecord = {
          runId,
          stepId: step.id,
          role: step.role,
          agentId,
          model: effectiveModel(manifest),
          packVersions,
          harnessVersion: DSH_VERSION,
          exitCode: res.exitCode,
          durationMs,
          usage: res.usage ?? null,
          error,
        };
        stepRecords.push(record);
        const runRecord: RunRecord = {
          runId,
          taskId: workflow.id,
          arm: arm.id,
          agentId,
          model: effectiveModel(manifest),
          packVersions,
          harnessVersion: DSH_VERSION,
          exitCode: res.exitCode,
          durationMs,
          usage: res.usage ?? null,
          checks: [],
          error,
        };
        const stepDir = join(root, "runs", runId);
        mkdirSync(stepDir, { recursive: true });
        writeFileSync(join(stepDir, "run.json"), JSON.stringify(runRecord, null, 2) + "\n");
        totalDurationMs += durationMs;
        if (res.usage) totalTokens += res.usage.inputTokens + res.usage.outputTokens;
        if (error) {
          chainError = error;
          break;
        }
      }

      let checks: CheckResult[] = [];
      if (!chainError) {
        for (const check of workflow.checks) {
          const proc = spawnSync("/bin/sh", ["-c", check.command], { cwd: workspace, encoding: "utf8" });
          const exitCode = proc.status ?? 1;
          checks.push({
            id: check.id,
            passed: exitCode === 0,
            exitCode,
            output: `${proc.stdout ?? ""}${proc.stderr ?? ""}`.trim(),
          });
        }
      }
      const pass = !chainError && checks.length === workflow.checks.length && checks.every((c) => c.passed);
      if (pass) passes++;
      runs.push({ repeat, steps: stepRecords, checks, pass, error: chainError });
    }
    armReports[arm.id] = {
      repeats: suite.repeats,
      passes,
      passRate: suite.repeats > 0 ? passes / suite.repeats : null,
      totalTokens,
      totalDurationMs,
      runs,
    };
  }

  const runGroupId = `eval-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const reportDir = join(root, "out", "evals", suiteId);
  mkdirSync(reportDir, { recursive: true });
  const reportPath = `out/evals/${suiteId}/${runGroupId}.json`;
  writeFileSync(
    join(root, reportPath),
    JSON.stringify({ suiteId, runGroupId, workflowId: workflow.id, arms: armReports }, null, 2) + "\n",
  );
  return { ok: true, reportPath, results: [], errors: [] };
}
