import { afterEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runSuite } from "../src/eval-runner.ts";

const CLI = join(import.meta.dir, "..", "src", "cli.ts");
const roots: string[] = [];

const FAKE_DSH = `#!/bin/bash
if [ "$1" = "--version" ]; then echo "0.4.0-rc.1"; exit 0; fi
case " $* " in
  *" --dump-config "*) exit 0;;
esac
prompt="\${@: -1}"
if [ -n "$FAKE_DSH_LOG" ]; then
  echo "CWD:$PWD" >> "$FAKE_DSH_LOG"
  echo "LS:$(ls -A | tr '\\n' ',')" >> "$FAKE_DSH_LOG"
  echo "PROMPT:$prompt" >> "$FAKE_DSH_LOG"
fi
if [[ "$prompt" == *"FAIL_RUN"* ]]; then
  printf '{"type":"status","phase":"step_end","usage":{"inputTokens":3,"outputTokens":1}}\\n'
  printf '{"type":"final","reason":{"kind":"error","error":{"code":"FAKE_FAIL","message":"forced failure"}},"text":""}\\n'
  exit 1
fi
echo ok > ok.txt
printf '{"type":"status","phase":"step_end","usage":{"inputTokens":10,"outputTokens":5}}\\n'
printf '{"type":"final","text":"done"}\\n'
exit 0
`;

function setup(): { root: string; fake: string; log: string } {
  const root = mkdtempSync(join(tmpdir(), "hua-eval-"));
  roots.push(root);
  const fake = join(root, "fake-dsh");
  writeFileSync(fake, FAKE_DSH);
  chmodSync(fake, 0o755);
  const log = join(root, "fake.log");
  process.env.HUA_DSH_BIN = fake;
  process.env.FAKE_DSH_LOG = log;

  mkdirSync(join(root, "packs", "ba-core"), { recursive: true });
  writeFileSync(join(root, "packs", "ba-core", "SKILL.md"), "---\nname: ba-core\ndescription: BA\n---\nBody\n");
  mkdirSync(join(root, "agents"), { recursive: true });
  mkdirSync(join(root, "evals", "tasks"), { recursive: true });
  mkdirSync(join(root, "evals", "suites"), { recursive: true });
  mkdirSync(join(root, "fixtures", "ws"), { recursive: true });
  writeFileSync(join(root, "fixtures", "ws", "input.txt"), "hello\n");

  writeFileSync(
    join(root, "agents", "general.yaml"),
    "id: general\ndescription: General\nprompt: Be general\npacks: []\ntools: [read]\n",
  );
  writeFileSync(
    join(root, "agents", "ba-analyst.yaml"),
    "id: ba-analyst\ndescription: BA\nprompt: Be BA\npacks: [ba-core]\ntools: [read, skill]\n",
  );
  writeFileSync(
    join(root, "agents", "other-agent.yaml"),
    "id: other-agent\ndescription: Other\nprompt: Other\npacks: []\ntools: []\nmodel: other/model\n",
  );
  return { root, fake, log };
}

function writeTask(root: string, id: string, opts: { prompt?: string; checks?: { id: string; command: string }[]; role?: string } = {}) {
  const checks = opts.checks ?? [{ id: "ok", command: "test -f ok.txt" }];
  const role = opts.role ? `role: ${opts.role}\n` : "";
  const lines = [
    `id: ${id}`,
    `${role}prompt: ${JSON.stringify(opts.prompt ?? `Prompt ${id}`)}`,
    "fixture: fixtures/ws",
    "checks:",
    ...checks.flatMap((c) => [`  - id: ${c.id}`, `    command: ${JSON.stringify(c.command)}`]),
  ];
  writeFileSync(join(root, "evals", "tasks", `${id}.yaml`), lines.join("\n") + "\n");
}

function writeSuite(
  root: string,
  id: string,
  opts: { tasks: string[]; arms: { id: string; agent: string }[]; repeats?: number },
) {
  const lines = [
    `id: ${id}`,
    "tasks:",
    ...opts.tasks.map((t) => `  - ${t}`),
    "arms:",
    ...opts.arms.flatMap((a) => [`  - id: ${a.id}`, `    agent: ${a.agent}`]),
    ...(opts.repeats ? [`repeats: ${opts.repeats}`] : []),
  ];
  writeFileSync(join(root, "evals", "suites", `${id}.yaml`), lines.join("\n") + "\n");
}

afterEach(() => {
  delete process.env.HUA_DSH_BIN;
  delete process.env.FAKE_DSH_LOG;
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("eval runner", () => {
  test("AC-1/AC-6/AC-8 valid suite runs tasks x arms and writes report", () => {
    const { root } = setup();
    writeTask(root, "smoke", { role: "BA" });
    writeSuite(root, "smoke", {
      tasks: ["smoke"],
      arms: [
        { id: "general", agent: "general" },
        { id: "specialist", agent: "ba-analyst" },
      ],
      repeats: 2,
    });
    const result = runSuite(root, "smoke");
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.results).toHaveLength(4);
    expect(result.reportPath).toBeTruthy();
    expect(existsSync(join(root, result.reportPath!))).toBe(true);

    const record = result.results[0];
    const specialist = result.results.find((r) => r.arm === "specialist")!;
    for (const key of [
      "runId",
      "taskId",
      "arm",
      "agentId",
      "model",
      "packVersions",
      "harnessVersion",
      "exitCode",
      "durationMs",
      "usage",
      "checks",
      "error",
    ]) {
      expect(record).toHaveProperty(key);
    }
    expect(specialist.packVersions).toEqual([{ id: "ba-core", content_hash: expect.any(String) }]);
    expect(existsSync(join(root, "runs", record.runId, "run.json"))).toBe(true);

    const report = JSON.parse(readFileSync(join(root, result.reportPath!), "utf8"));
    expect(report.arms.general.passRate).toBe(1);
    expect(typeof report.arms.general.passVariance).toBe("number");
    expect(typeof report.arms.general.tokensPerPassedTask).toBe("number");
  });

  test("AC-2 missing task or agent rejects before running anything", () => {
    const { root } = setup();
    writeTask(root, "smoke");
    writeSuite(root, "bad-refs", { tasks: ["missing-task"], arms: [{ id: "general", agent: "general" }] });
    const result = runSuite(root, "bad-refs");
    expect(result.ok).toBe(false);
    expect(result.results).toEqual([]);
    expect(existsSync(join(root, "runs"))).toBe(false);
  });

  test("AC-3 arms with different models rejected", () => {
    const { root } = setup();
    writeTask(root, "smoke");
    writeSuite(root, "model-mismatch", {
      tasks: ["smoke"],
      arms: [
        { id: "a", agent: "general" },
        { id: "b", agent: "other-agent" },
      ],
    });
    const result = runSuite(root, "model-mismatch");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === "arms")).toBe(true);
  });

  test("AC-4 each run gets a fresh workspace copy", () => {
    const { root, log } = setup();
    writeTask(root, "smoke");
    writeSuite(root, "fresh", { tasks: ["smoke"], arms: [{ id: "general", agent: "general" }], repeats: 2 });
    const result = runSuite(root, "fresh");
    expect(result.ok).toBe(true);
    const lines = readFileSync(log, "utf8").trim().split("\n").filter((l) => l.startsWith("LS:"));
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines[0]).toBe("LS:input.txt,");
    expect(lines[1]).toBe("LS:input.txt,");
  });

  test("AC-5 checks run after agent; fail records exitCode and output", () => {
    const { root } = setup();
    writeTask(root, "mixed", {
      checks: [
        { id: "pass", command: "test -f ok.txt" },
        { id: "fail", command: "echo boom >&2; exit 3" },
      ],
    });
    writeSuite(root, "mixed", { tasks: ["mixed"], arms: [{ id: "general", agent: "general" }] });
    const result = runSuite(root, "mixed");
    const record = result.results[0];
    expect(record.checks[0]).toMatchObject({ id: "pass", passed: true, exitCode: 0 });
    expect(record.checks[1]).toMatchObject({ id: "fail", passed: false, exitCode: 3 });
    expect(record.checks[1].output).toContain("boom");
  });

  test("AC-7 adapter error is recorded and suite continues", () => {
    const { root } = setup();
    writeTask(root, "fail-run", { prompt: "FAIL_RUN please" });
    writeTask(root, "ok-run", { prompt: "MAKE_OK please" });
    writeSuite(root, "continue", {
      tasks: ["fail-run", "ok-run"],
      arms: [{ id: "general", agent: "general" }],
    });
    const result = runSuite(root, "continue");
    expect(result.ok).toBe(true);
    expect(result.results).toHaveLength(2);
    expect(result.results[0].error?.code).toBe("FAKE_FAIL");
    expect(result.results[0].checks).toEqual([]);
    expect(result.results[1].error).toBeNull();
  });

  test("AC-9 task prompt is sent verbatim", () => {
    const { root, log } = setup();
    const prompt = "PROMPT_MARKER do the thing";
    writeTask(root, "smoke", { prompt });
    writeSuite(root, "prompt", { tasks: ["smoke"], arms: [{ id: "general", agent: "general" }] });
    runSuite(root, "prompt");
    const prompts = readFileSync(log, "utf8").split("\n").filter((l) => l.startsWith("PROMPT:"));
    expect(prompts[0]).toBe(`PROMPT:${prompt}`);
    expect(prompts[0]).not.toContain("smoke");
    expect(prompts[0]).not.toContain("general");
  });

  test("AC-10 CLI exits 0 on completed suite and 1 on bad config", () => {
    const { root } = setup();
    writeTask(root, "smoke");
    writeSuite(root, "cli-ok", { tasks: ["smoke"], arms: [{ id: "general", agent: "general" }] });
    writeSuite(root, "cli-bad", { tasks: ["missing"], arms: [{ id: "general", agent: "general" }] });

    const ok = Bun.spawnSync(["bun", CLI, "eval", "run", "cli-ok"], { cwd: root, env: { ...process.env } });
    expect(ok.exitCode).toBe(0);
    expect(JSON.parse(ok.stdout.toString()).ok).toBe(true);

    const bad = Bun.spawnSync(["bun", CLI, "eval", "run", "cli-bad"], { cwd: root, env: { ...process.env } });
    expect(bad.exitCode).toBe(1);
    expect(JSON.parse(bad.stdout.toString()).ok).toBe(false);
  });
});
