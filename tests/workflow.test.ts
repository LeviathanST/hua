import { afterEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runSuite } from "../src/eval-runner.ts";

const roots: string[] = [];

const FAKE = `#!/bin/bash
if [ "$1" = "--version" ]; then echo "0.4.0-rc.2"; exit 0; fi
case " $* " in
  *" --dump-config "*) exit 0;;
esac
prompt="\${@: -1}"
if [ -n "$FAKE_DSH_LOG" ]; then
  echo "CWD:$PWD" >> "$FAKE_DSH_LOG"
  echo "PROMPT:$prompt" >> "$FAKE_DSH_LOG"
fi
if [[ "$prompt" == *"FAIL_RUN"* ]]; then
  printf '{"type":"status","phase":"step_end","usage":{"inputTokens":1,"outputTokens":1}}\\n'
  printf '{"type":"final","reason":{"kind":"error","error":{"code":"FAKE_FAIL","message":"boom"}},"text":""}\\n'
  exit 1
fi
mkdir -p artifacts
if [[ "$prompt" == *"STEP_A"* ]]; then echo a > artifacts/a.txt; fi
if [[ "$prompt" == *"STEP_B"* ]]; then echo b > artifacts/b.txt; fi
if [[ "$prompt" == *"STEP_C"* ]]; then echo c > artifacts/c.txt; fi
printf '{"type":"status","phase":"step_end","usage":{"inputTokens":10,"outputTokens":5}}\\n'
printf '{"type":"final","text":"done"}\\n'
exit 0
`;

function setup(): { root: string; log: string } {
  const root = mkdtempSync(join(tmpdir(), "hua-wf-"));
  roots.push(root);
  const fake = join(root, "fake-dsh");
  writeFileSync(fake, FAKE);
  chmodSync(fake, 0o755);
  const log = join(root, "fake.log");
  process.env.HUA_DSH_BIN = fake;
  process.env.FAKE_DSH_LOG = log;

  mkdirSync(join(root, "agents"), { recursive: true });
  writeFileSync(
    join(root, "agents", "agent-a.yaml"),
    "id: agent-a\ndescription: Agent A\nprompt: Do step\npacks: []\ntools: []\n",
  );
  mkdirSync(join(root, "evals", "workflows"), { recursive: true });
  mkdirSync(join(root, "evals", "suites"), { recursive: true });
  mkdirSync(join(root, "evals", "fixtures", "wf"), { recursive: true });
  writeFileSync(join(root, "evals", "fixtures", "wf", "README.md"), "starter\n");
  return { root, log };
}

function writeWorkflow(root: string, id: string, opts: { steps?: unknown[]; checks?: unknown[] } = {}) {
  const steps = opts.steps ?? [
    { id: "ba", role: "ba", prompt: "STEP_A do ba" },
    { id: "be", role: "be", prompt: "STEP_B do be" },
    { id: "fe", role: "fe", prompt: "STEP_C do fe" },
  ];
  const checks = opts.checks ?? [
    { id: "a", command: "test -f artifacts/a.txt" },
    { id: "b", command: "test -f artifacts/b.txt" },
    { id: "c", command: "test -f artifacts/c.txt" },
  ];
  writeFileSync(
    join(root, "evals", "workflows", `${id}.yaml`),
    `id: ${id}\nfixture: evals/fixtures/wf\nsteps:\n${steps
      .map((s) => {
        const x = s as Record<string, string>;
        return `  - id: ${x.id}\n    role: ${x.role}\n    prompt: ${JSON.stringify(x.prompt)}`;
      })
      .join("\n")}\nchecks:\n${checks
      .map((c) => {
        const x = c as Record<string, string>;
        return `  - id: ${x.id}\n    command: ${JSON.stringify(x.command)}`;
      })
      .join("\n")}\n`,
  );
}

function writeWorkflowSuite(root: string, id: string, opts: { workflow?: string; arms?: unknown[] } = {}) {
  const workflow = opts.workflow ?? "wf";
  const arms = opts.arms ?? [{ id: "general", agents: { ba: "agent-a", be: "agent-a", fe: "agent-a" } }];
  const text = arms
    .map((a) => {
      const x = a as { id: string; agents: Record<string, string> };
      const agents = Object.entries(x.agents ?? {})
        .map(([k, v]) => `      ${k}: ${v}`)
        .join("\n");
      return `  - id: ${x.id}\n    agents:\n${agents}`;
    })
    .join("\n");
  writeFileSync(join(root, "evals", "suites", `${id}.yaml`), `id: ${id}\nworkflow: ${workflow}\narms:\n${text}\n`);
}

afterEach(() => {
  delete process.env.HUA_DSH_BIN;
  delete process.env.FAKE_DSH_LOG;
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("workflow runner", () => {
  test("AC-11/12/14/16 runs steps sequentially in one workspace and reports", () => {
    const { root, log } = setup();
    writeWorkflow(root, "wf");
    writeWorkflowSuite(root, "wf-suite");
    const result = runSuite(root, "wf-suite");
    expect(result.ok).toBe(true);
    expect(result.reportPath).toBeTruthy();
    const report = JSON.parse(readFileSync(join(root, result.reportPath!), "utf8"));
    const arm = report.arms.general;
    expect(arm.runs).toHaveLength(1);
    const run = arm.runs[0];
    expect(run.pass).toBe(true);
    expect(run.checks.map((c: { id: string }) => c.id)).toEqual(["a", "b", "c"]);
    expect(run.steps).toHaveLength(3);
    const runIds = run.steps.map((s: { runId: string }) => s.runId);
    expect(new Set(runIds).size).toBe(3);
    for (const s of run.steps) {
      expect(s).toHaveProperty("stepId");
      expect(s).toHaveProperty("role");
      expect(s).toHaveProperty("agentId");
      expect(s).toHaveProperty("exitCode");
      expect(s).toHaveProperty("usage");
      expect(existsSync(join(root, "runs", s.runId, "run.json"))).toBe(true);
    }
    const lines = readFileSync(log, "utf8").split("\n");
    const cwds = lines.filter((l) => l.startsWith("CWD:"));
    expect(new Set(cwds).size).toBe(1);
    const prompts = lines.filter((l) => l.startsWith("PROMPT:"));
    expect(prompts).toEqual(["PROMPT:STEP_A do ba", "PROMPT:STEP_B do be", "PROMPT:STEP_C do fe"]);
  });

  test("AC-14 failing final check marks arm run failed", () => {
    const { root } = setup();
    writeWorkflow(root, "wf", {
      checks: [
        { id: "ok", command: "test -f artifacts/a.txt" },
        { id: "bad", command: "exit 4" },
      ],
    });
    writeWorkflowSuite(root, "wf-suite");
    const result = runSuite(root, "wf-suite");
    const report = JSON.parse(readFileSync(join(root, result.reportPath!), "utf8"));
    const run = report.arms.general.runs[0];
    expect(run.pass).toBe(false);
    expect(run.checks[0].passed).toBe(true);
    expect(run.checks[1]).toMatchObject({ passed: false, exitCode: 4 });
  });

  test("AC-15 missing agent for role rejects before any run", () => {
    const { root } = setup();
    writeWorkflow(root, "wf");
    writeWorkflowSuite(root, "bad-suite", {
      arms: [{ id: "general", agents: { ba: "agent-a", be: "agent-a" } }],
    });
    const result = runSuite(root, "bad-suite");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === "arms")).toBe(true);
    expect(existsSync(join(root, "runs"))).toBe(false);
  });

  test("AC-15 missing fixture rejects before any run", () => {
    const { root } = setup();
    writeWorkflow(root, "wf");
    rmSync(join(root, "evals", "fixtures", "wf"), { recursive: true, force: true });
    writeWorkflowSuite(root, "wf-suite");
    const result = runSuite(root, "wf-suite");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === "fixture")).toBe(true);
    expect(existsSync(join(root, "runs"))).toBe(false);
  });

  test("step error stops chain and records error", () => {
    const { root } = setup();
    writeWorkflow(root, "wf", {
      steps: [
        { id: "ba", role: "ba", prompt: "STEP_A ok" },
        { id: "be", role: "be", prompt: "FAIL_RUN bad" },
        { id: "fe", role: "fe", prompt: "STEP_C never" },
      ],
    });
    writeWorkflowSuite(root, "wf-suite");
    const result = runSuite(root, "wf-suite");
    const report = JSON.parse(readFileSync(join(root, result.reportPath!), "utf8"));
    const run = report.arms.general.runs[0];
    expect(run.pass).toBe(false);
    expect(run.error.code).toBe("FAKE_FAIL");
    expect(run.steps).toHaveLength(2);
    expect(run.checks).toEqual([]);
  });
});
