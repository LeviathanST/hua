import { afterEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderDshAgent, runDshTask, validateDshAgent, type AgentSpec } from "../src/adapters/dsh.ts";
import type { Manifest } from "../src/manifest-compiler.ts";

const roots: string[] = [];

const FAKE = `#!/bin/bash
if [ "$1" = "--version" ]; then echo "\${FAKE_DSH_VERSION:-0.4.0-rc.2}"; exit 0; fi
case " $* " in
  *" --dump-config "*) exit 0;;
esac
prompt="\${@: -1}"
patch=""
prev=""
for a in "$@"; do
  if [ "$prev" = "--patch" ]; then patch="$a"; fi
  prev="$a"
done
if [ -n "$FAKE_DSH_LOG" ]; then
  {
    echo "CWD:$PWD"
    echo "DSH_HOME:$DSH_HOME"
    echo "PROMPT:$prompt"
    echo "PATCH_BEGIN"
    [ -n "$patch" ] && cat "$patch"
    echo "PATCH_END"
  } >> "$FAKE_DSH_LOG"
fi
if [ "$FAKE_FAIL_MODE" = "missing_credential" ]; then
  echo "dsh: MISSING_CREDENTIAL: no credential for route opencode-free" >&2
  exit 1
fi
if [ "$FAKE_FAIL_MODE" = "run_error" ]; then
  printf '{"type":"status","phase":"step_end","usage":{"inputTokens":1,"outputTokens":1}}\\n'
  printf '{"type":"final","reason":{"kind":"error","error":{"code":"MODEL_BAD","message":"bad model"}},"text":""}\\n'
  exit 1
fi
echo done > out.txt
printf '{"type":"status","phase":"step_end","usage":{"inputTokens":11,"outputTokens":7}}\\n'
printf '{"type":"final","text":"FAKE_OK"}\\n'
exit 0
`;

function setup(): { root: string; fake: string; log: string } {
  const root = mkdtempSync(join(tmpdir(), "hua-adapter-"));
  roots.push(root);
  const fake = join(root, "fake-dsh");
  writeFileSync(fake, FAKE);
  chmodSync(fake, 0o755);
  const log = join(root, "fake.log");
  process.env.HUA_DSH_BIN = fake;
  process.env.FAKE_DSH_LOG = log;
  const dshHome = join(root, "shared-dsh-home");
  mkdirSync(dshHome, { recursive: true });
  process.env.HUA_DSH_HOME = dshHome;
  delete process.env.FAKE_DSH_VERSION;
  delete process.env.FAKE_FAIL_MODE;
  return { root, fake, log };
}

function spec(overrides: Partial<Manifest> = {}): AgentSpec {
  const manifest: Manifest = {
    id: "good",
    description: "Agent",
    prompt: "PROMPT_IN_MANIFEST",
    packs: [],
    tools: [],
    model: "inherit",
    context: "isolated",
    mcps: [],
    ...overrides,
  };
  return {
    manifest,
    packs: [],
    knowledge: null,
    generalSkillsDir: join(tmpdir(), "hua-adapter-spec", "skills", "general"),
    platformRoot: join(tmpdir(), "hua-adapter-spec"),
    dataRoot: join(tmpdir(), "hua-adapter-spec", "data"),
  };
}

function readLog(log: string): string {
  try {
    return readFileSync(log, "utf8");
  } catch {
    return "";
  }
}

afterEach(() => {
  delete process.env.HUA_DSH_BIN;
  delete process.env.HUA_DSH_HOME;
  delete process.env.FAKE_DSH_LOG;
  delete process.env.FAKE_DSH_VERSION;
  delete process.env.FAKE_FAIL_MODE;
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("dsh adapter run contract", () => {
  test("AC-2 version mismatch is rejected by validate and run", () => {
    const { root } = setup();
    const bad = join(root, "bad-dsh");
    writeFileSync(bad, "#!/bin/bash\necho 0.0.0\n");
    chmodSync(bad, 0o755);
    process.env.HUA_DSH_BIN = bad;

    const validation = validateDshAgent(spec());
    expect(validation.ok).toBe(false);
    expect(validation.errors[0].message).toContain("DSH_VERSION_MISMATCH");

    const run = runDshTask(root, spec(), "hello");
    expect(run.ok).toBe(false);
    expect(run.error?.code).toBe("DSH_VERSION_MISMATCH");
  });

  test("AC-3/AC-4/AC-5 render patch carries prompt, disables instructions and host skills", () => {
    const { root } = setup();
    const result = runDshTask(root, spec(), "do task");
    expect(result.ok).toBe(true);
    const log = readLog(join(root, "fake.log"));
    expect(log).toContain("PROMPT_IN_MANIFEST");
    expect(log).toContain("includeHarnessIdentity: false");
    expect(log).toContain("- id: agent-instructions\n  disabled: true");
    for (const id of ["skill-office", "official-plugins", "personalized-pages", "upstream-skills", "tool-ask-user"]) {
      expect(log).toContain(`- id: ${id}\n  disabled: true`);
    }
  });

  test("AC-6 empty tools disables all tool plugins including ask-user", () => {
    const rendered = renderDshAgent(spec({ tools: [] }));
    const patch = rendered.files[0].content;
    for (const id of ["tool-fs", "tool-fs-search", "tool-web", "tool-skill", "tool-bash", "tool-pwsh", "tool-subagent", "tool-ask-user"]) {
      expect(patch).toContain(`- id: ${id}\n  disabled: true`);
    }
  });

  test("AC-7/AC-10 two runs use distinct run ids and workspace, shared DSH_HOME", () => {
    const { root } = setup();
    const first = runDshTask(root, spec(), "one");
    const second = runDshTask(root, spec(), "two");
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(first.runId).not.toBe(second.runId);
    const log = readLog(join(root, "fake.log"));
    const cwds = log.split("\n").filter((l) => l.startsWith("CWD:"));
    const homes = log.split("\n").filter((l) => l.startsWith("DSH_HOME:"));
    expect(cwds[0]).not.toBe(cwds[1]);
    expect(homes[0]).toBe(homes[1]);
    expect(homes[0]).toBe(`DSH_HOME:${process.env.HUA_DSH_HOME}`);
    expect(first.eventsFile).not.toBe(second.eventsFile);
  });

  test("AC-8 run result shape and raw events file", () => {
    const { root } = setup();
    const result = runDshTask(root, spec(), "do task");
    expect(result.ok).toBe(true);
    expect(result.runId).toBeTruthy();
    expect(result.exitCode).toBe(0);
    expect(result.finalText).toBe("FAKE_OK");
    expect(result.usage).toEqual({ inputTokens: 11, outputTokens: 7 });
    expect(result.eventsFile).toBe(`runs/${result.runId}/events.jsonl`);
    const raw = readFileSync(join(root, result.eventsFile!), "utf8");
    expect(raw).toContain('"type":"final"');
    expect(raw).toContain("FAKE_OK");
  });

  test("AC-9 missing credential returns coded error without fallback", () => {
    const { root } = setup();
    process.env.FAKE_FAIL_MODE = "missing_credential";
    const result = runDshTask(root, spec(), "do task");
    expect(result.ok).toBe(false);
    expect(result.exitCode).toBe(1);
    expect(result.error?.code).toBe("MISSING_CREDENTIAL");
    expect(result.error?.message.length).toBeGreaterThan(0);
  });

  test("AC-10 run does not modify existing profile patch in shared DSH_HOME", () => {
    const { root } = setup();
    const dshHome = process.env.HUA_DSH_HOME!;
    mkdirSync(join(dshHome, "profiles", "headless"), { recursive: true });
    writeFileSync(join(dshHome, "profiles", "headless", "cordis.patch.yml"), "original\n");
    writeFileSync(join(dshHome, ".credentials.yaml"), "secret\n");
    const result = runDshTask(root, spec(), "do task");
    expect(result.ok).toBe(true);
    expect(readFileSync(join(dshHome, "profiles", "headless", "cordis.patch.yml"), "utf8")).toBe("original\n");
    expect(readFileSync(join(dshHome, ".credentials.yaml"), "utf8")).toBe("secret\n");
    expect(readdirSync(join(dshHome, "profiles"))).toEqual(["headless"]);
  });

  test("AC-12 compile and runtime error shapes", () => {
    const rendered = renderDshAgent(spec({ context: "session" }));
    expect(rendered.ok).toBe(false);
    for (const error of rendered.errors) {
      expect(error).toHaveProperty("path");
      expect(error).toHaveProperty("field");
      expect(error).toHaveProperty("message");
    }

    const { root } = setup();
    process.env.FAKE_FAIL_MODE = "run_error";
    const result = runDshTask(root, spec(), "do task");
    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("MODEL_BAD");
    expect(result.error?.message).toContain("bad model");
  });
});
