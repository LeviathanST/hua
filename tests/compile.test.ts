import { afterEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compileAgent } from "../src/manifest-compiler.ts";

const CLI = join(import.meta.dir, "..", "src", "cli.ts");
const roots: string[] = [];

const FAKE_DSH = `#!/bin/bash
if [ "$1" = "--version" ]; then echo "0.4.0-rc.2"; exit 0; fi
exit 0
`;

function setup(): string {
  const dir = mkdtempSync(join(tmpdir(), "hua-compile-"));
  roots.push(dir);
  const fake = join(dir, "fake-dsh");
  writeFileSync(fake, FAKE_DSH);
  chmodSync(fake, 0o755);
  process.env.HUA_DSH_BIN = fake;
  process.env.HUA_DATA_HOME = join(dir, "data-home");
  process.env.HUA_DSH_HOME = join(dir, "dsh-home");
  mkdirSync(process.env.HUA_DATA_HOME, { recursive: true });
  mkdirSync(process.env.HUA_DSH_HOME, { recursive: true });
  mkdirSync(join(dir, "packs", "ba-core"), { recursive: true });
  mkdirSync(join(dir, "agents"), { recursive: true });
  writeFileSync(
    join(dir, "packs", "ba-core", "SKILL.md"),
    "---\nname: ba-core\ndescription: BA pack\n---\n\nPACK_MARKER_DO_NOT_COPY\n",
  );
  return dir;
}

function writeAgent(base: string, id: string, extra = ""): void {
  writeFileSync(
    join(base, "agents", `${id}.yaml`),
    `id: ${id}\ndescription: Agent ${id}\nprompt: Do the work\npacks: [ba-core]\ntools: [read, skill]\n${extra}`,
  );
}

afterEach(() => {
  delete process.env.HUA_DSH_BIN;
  delete process.env.HUA_DATA_HOME;
  delete process.env.HUA_DSH_HOME;
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("compile agent", () => {
  test("compiles valid agent idempotently and does not copy pack content", () => {
    const base = setup();
    writeAgent(base, "good");

    const first = compileAgent(base, "good", "dsh");
    expect(first.ok).toBe(true);
    expect(first.outputs).toEqual(["out/dsh/good/cordis.patch.yml", "out/dsh/good/hua-guard.mjs"]);
    const outFile = join(base, "out", "dsh", "good", "cordis.patch.yml");
    const content = readFileSync(outFile, "utf8");
    expect(content).toContain("Do the work");
    expect(content).not.toContain("PACK_MARKER_DO_NOT_COPY");
    const guard = readFileSync(join(base, "out", "dsh", "good", "hua-guard.mjs"), "utf8");

    const second = compileAgent(base, "good", "dsh");
    expect(second.ok).toBe(true);
    expect(readFileSync(outFile, "utf8")).toBe(content);
    expect(readFileSync(join(base, "out", "dsh", "good", "hua-guard.mjs"), "utf8")).toBe(guard);
  });

  test("invalid pack writes no output", () => {
    const base = setup();
    writeFileSync(
      join(base, "agents", "bad-pack.yaml"),
      "id: bad-pack\ndescription: Bad\nprompt: Work\npacks: [missing-pack]\ntools: []\n",
    );
    const result = compileAgent(base, "bad-pack", "dsh");
    expect(result.ok).toBe(false);
    expect(result.outputs).toEqual([]);
    expect(existsSync(join(base, "out", "dsh", "bad-pack"))).toBe(false);
  });

  test("AC-7 manifest with empty packs and tools compiles", () => {
    const base = setup();
    writeFileSync(
      join(base, "agents", "empty.yaml"),
      "id: empty\ndescription: Empty agent\nprompt: Just talk\npacks: []\ntools: []\n",
    );
    const result = compileAgent(base, "empty", "dsh");
    expect(result.ok).toBe(true);
    expect(result.outputs).toEqual(["out/dsh/empty/cordis.patch.yml", "out/dsh/empty/hua-guard.mjs"]);
  });

  test("AC-13 knowledge comes from data root and draft is ignored", () => {
    const base = setup();
    writeAgent(base, "knowledge");
    const dataAgent = join(process.env.HUA_DATA_HOME!, "agents", "knowledge");
    mkdirSync(dataAgent, { recursive: true });
    writeFileSync(join(dataAgent, "KNOWLEDGE.md"), "BASE_KNOWLEDGE_FROM_DATA\n");
    writeFileSync(join(dataAgent, "KNOWLEDGE.draft.md"), "DRAFT_SHOULD_NOT_APPEAR\n");
    mkdirSync(join(base, "agents", "knowledge"), { recursive: true });
    writeFileSync(join(base, "agents", "knowledge", "KNOWLEDGE.md"), "REPO_KNOWLEDGE_SHOULD_NOT_APPEAR\n");

    const result = compileAgent(base, "knowledge", "dsh");
    expect(result.ok).toBe(true);
    const content = readFileSync(join(base, "out", "dsh", "knowledge", "cordis.patch.yml"), "utf8");
    expect(content).toContain("BASE_KNOWLEDGE_FROM_DATA");
    expect(content.indexOf("BASE_KNOWLEDGE_FROM_DATA")).toBeLessThan(content.indexOf("Do the work"));
    expect(content).not.toContain("DRAFT_SHOULD_NOT_APPEAR");
    expect(content).not.toContain("REPO_KNOWLEDGE_SHOULD_NOT_APPEAR");
  });

  test("AC-13 empty KNOWLEDGE.md in data root is rejected", () => {
    const base = setup();
    writeAgent(base, "empty-knowledge");
    const dataAgent = join(process.env.HUA_DATA_HOME!, "agents", "empty-knowledge");
    mkdirSync(dataAgent, { recursive: true });
    writeFileSync(join(dataAgent, "KNOWLEDGE.md"), "  \n");
    const result = compileAgent(base, "empty-knowledge", "dsh");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.path === "agents/empty-knowledge/KNOWLEDGE.md")).toBe(true);
  });

  test("AC-12 CLI agent validate and compile exit 0 on valid, 1 on invalid", () => {
    const base = setup();
    writeAgent(base, "good");

    const validateOk = Bun.spawnSync(["bun", CLI, "agent", "validate", "good"], { cwd: base, env: { ...process.env } });
    expect(validateOk.exitCode).toBe(0);
    expect(JSON.parse(validateOk.stdout.toString()).ok).toBe(true);

    const compileOk = Bun.spawnSync(["bun", CLI, "agent", "compile", "good", "--harness", "dsh"], { cwd: base, env: { ...process.env } });
    expect(compileOk.exitCode).toBe(0);
    const compiled = JSON.parse(compileOk.stdout.toString());
    expect(compiled.ok).toBe(true);
    expect(compiled.outputs).toEqual(["out/dsh/good/cordis.patch.yml", "out/dsh/good/hua-guard.mjs"]);

    const validateBad = Bun.spawnSync(["bun", CLI, "agent", "validate", "missing"], { cwd: base, env: { ...process.env } });
    expect(validateBad.exitCode).toBe(1);
    expect(JSON.parse(validateBad.stdout.toString()).ok).toBe(false);
  });

  test("context session returns CONTEXT_UNSUPPORTED", () => {
    const base = setup();
    writeAgent(base, "session-agent", "context: session\n");
    const result = compileAgent(base, "session-agent", "dsh");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes("CONTEXT_UNSUPPORTED"))).toBe(true);
  });
});
