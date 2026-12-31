import { afterEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { validateAgent, loadManifest, type Manifest } from "../src/manifest-compiler.ts";
import { validatePack } from "../src/pack-store.ts";

const roots: string[] = [];

function setup(): string {
  const dir = mkdtempSync(join(tmpdir(), "hua-agent-"));
  roots.push(dir);
  process.env.HUA_DATA_HOME = join(dir, "data-home");
  mkdirSync(process.env.HUA_DATA_HOME, { recursive: true });
  mkdirSync(join(dir, "packs"), { recursive: true });
  mkdirSync(join(dir, "agents"), { recursive: true });
  writePackage(dir, "ba-core");
  return dir;
}

function writePackage(base: string, id: string): void {
  const dir = join(base, "packs", id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), `---\nname: ${id}\ndescription: Pack ${id}\n---\nBody\n`);
}

function writeAgent(base: string, id: string, yaml: string): void {
  writeFileSync(join(base, "agents", `${id}.yaml`), yaml);
}

function manifest(overrides: Partial<Manifest> = {}): string {
  const m = {
    id: "good",
    description: "An agent",
    prompt: "Do the thing",
    packs: ["ba-core"],
    tools: ["read", "skill"],
    ...overrides,
  };
  return Object.entries(m)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join("\n") + "\n";
}

afterEach(() => {
  delete process.env.HUA_DATA_HOME;
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("manifest validation", () => {
  test("valid manifest passes", () => {
    const base = setup();
    writeAgent(base, "good", manifest());
    expect(validateAgent(base, "good")).toEqual({ ok: true, errors: [] });
  });

  test("AC-2 missing required fields are reported per field", () => {
    const base = setup();
    writeAgent(base, "missing", "id: missing\n");
    const result = validateAgent(base, "missing");
    expect(result.ok).toBe(false);
    for (const field of ["description", "prompt", "packs", "tools"]) {
      expect(result.errors.some((e) => e.field === field)).toBe(true);
    }

    writeAgent(base, "no-id", "description: no id\nprompt: x\npacks: []\ntools: []\n");
    expect(validateAgent(base, "no-id").errors.some((e) => e.field === "id")).toBe(true);
  });

  test("AC-3 id mismatch or bad kebab-case is rejected on field id", () => {
    const base = setup();
    writeAgent(base, "wrong", manifest({ id: "other" }));
    expect(validateAgent(base, "wrong").errors.some((e) => e.field === "id")).toBe(true);

    writeAgent(base, "bad-id", manifest({ id: "Bad-Id" }));
    expect(validateAgent(base, "bad-id").errors.some((e) => e.field === "id")).toBe(true);
  });

  test("AC-4 unknown field is rejected", () => {
    const base = setup();
    writeAgent(base, "unknown-field", manifest() + "verify: []\n");
    const result = validateAgent(base, "unknown-field");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === "verify")).toBe(true);
  });

  test("AC-5 missing or invalid pack is rejected on field packs", () => {
    const base = setup();
    writeAgent(base, "bad-pack", manifest({ id: "bad-pack", packs: ["khong-ton-tai"] }));
    const result = validateAgent(base, "bad-pack");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === "packs")).toBe(true);

    mkdirSync(join(base, "packs", "broken"), { recursive: true });
    writeFileSync(join(base, "packs", "broken", "SKILL.md"), "---\nname: broken\n---\n");
    expect(validatePack(base, "broken").ok).toBe(false);
    writeAgent(base, "broken-pack", manifest({ id: "broken-pack", packs: ["broken"] }));
    expect(validateAgent(base, "broken-pack").errors.some((e) => e.field === "packs")).toBe(true);
  });

  test("AC-6 tool outside canonical list is rejected on field tools", () => {
    const base = setup();
    writeAgent(base, "bad-tool", manifest({ id: "bad-tool", tools: ["read", "bogus"] as Manifest["tools"] }));
    const result = validateAgent(base, "bad-tool");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === "tools")).toBe(true);
  });

  test("AC-7 empty packs and tools are valid", () => {
    const base = setup();
    writeAgent(base, "empty", manifest({ id: "empty", packs: [], tools: [] }));
    expect(validateAgent(base, "empty")).toEqual({ ok: true, errors: [] });
  });

  test("AC-10 multiple errors are collected in one call", () => {
    const base = setup();
    writeAgent(base, "many-errors", "id: many-errors\nunknown: x\n");
    const result = validateAgent(base, "many-errors");
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(3);
  });

  test("AC-11 bad context rejected; missing model accepted as inherit", () => {
    const base = setup();
    writeAgent(base, "bad-context", manifest({ id: "bad-context", context: "weird" as Manifest["context"] }));
    const bad = validateAgent(base, "bad-context");
    expect(bad.ok).toBe(false);
    expect(bad.errors.some((e) => e.field === "context")).toBe(true);

    writeAgent(base, "no-model", manifest({ id: "no-model" }));
    expect(validateAgent(base, "no-model")).toEqual({ ok: true, errors: [] });
    const loaded = loadManifest(base, "no-model");
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(loaded.manifest.model).toBe("inherit");
  });

  test("AC-14 valid mcps entries and wildcard default", () => {
    const base = setup();
    const mcps = [
      { name: "penpot", transport: "stdio", command: "penpot-mcp", args: ["--stdio"], env: { A: "b" }, tools: ["design"] },
      { name: "remote", transport: "streamable-http", tools: ["read"], url: "https://example.test/mcp", headers: { X: "y" } },
    ];
    writeAgent(base, "with-mcps", manifest({ id: "with-mcps", mcps } as Partial<Manifest>));
    expect(validateAgent(base, "with-mcps")).toEqual({ ok: true, errors: [] });
    const loaded = loadManifest(base, "with-mcps");
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.manifest.mcps[0].tools).toEqual(["design"]);
      expect(loaded.manifest.mcps[1].tools).toEqual(["read"]);
    }

    const wildcard = [
      { name: "penpot", transport: "stdio", command: "penpot-mcp" },
      { name: "remote", transport: "streamable-http", url: "https://example.test/mcp" },
    ];
    writeAgent(base, "with-wildcard", manifest({ id: "with-wildcard", mcps: wildcard } as Partial<Manifest>));
    expect(validateAgent(base, "with-wildcard")).toEqual({ ok: true, errors: [] });
    const wild = loadManifest(base, "with-wildcard");
    expect(wild.ok).toBe(true);
    if (wild.ok) {
      expect(wild.manifest.mcps[0].tools).toBe("*");
      expect(wild.manifest.mcps[1].tools).toBe("*");
    }
  });

  test("AC-15 bad mcps entries are rejected on field mcps", () => {
    const base = setup();
    const cases: Record<string, unknown[]> = {
      dup: [
        { name: "dup", transport: "stdio", command: "a" },
        { name: "dup", transport: "stdio", command: "b" },
      ],
      badname: [{ name: "Bad_Name", transport: "stdio", command: "a" }],
      badtransport: [{ name: "x", transport: "sse", command: "a" }],
      nocmd: [{ name: "x", transport: "stdio" }],
      nourl: [{ name: "x", transport: "streamable-http" }],
      emptytools: [{ name: "x", transport: "stdio", command: "a", tools: [] }],
      badtools: [{ name: "x", transport: "stdio", command: "a", tools: "all" }],
      unknown: [{ name: "x", transport: "stdio", command: "a", bogus: 1 }],
      cross: [{ name: "x", transport: "stdio", command: "a", url: "https://example.test" }],
      mixed: [
        { name: "a", transport: "stdio", command: "a" },
        { name: "b", transport: "stdio", command: "b", tools: ["ping"] },
      ],
    };
    for (const [id, mcps] of Object.entries(cases)) {
      writeAgent(base, id, manifest({ id, mcps } as Partial<Manifest>));
      const result = validateAgent(base, id);
      expect(result.ok).toBe(false);
      expect(result.errors.some((e) => e.field === "mcps")).toBe(true);
    }
  });
});
