import { afterEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { contentHash, listPacks, validatePack } from "../src/pack-store.ts";

const CLI = join(import.meta.dir, "..", "src", "cli.ts");
const roots: string[] = [];

function root(): string {
  const dir = mkdtempSync(join(tmpdir(), "hua-pack-"));
  roots.push(dir);
  mkdirSync(join(dir, "packs"), { recursive: true });
  return dir;
}

function writePack(base: string, id: string, skill: string, extra?: Record<string, string>): void {
  const dir = join(base, "packs", id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), skill);
  for (const [rel, text] of Object.entries(extra ?? {})) {
    const full = join(dir, rel);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, text);
  }
}

function goodSkill(id: string): string {
  return `---\nname: ${id}\ndescription: Pack ${id}\n---\n\nBody ${id}\n`;
}

afterEach(() => {
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("pack-store", () => {
  test("AC-1 valid pack is accepted and listed", () => {
    const base = root();
    writePack(base, "good", goodSkill("good"));
    expect(validatePack(base, "good")).toEqual({ ok: true, errors: [] });
    const listed = listPacks(base);
    expect(listed).toHaveLength(1);
    expect(listed[0].id).toBe("good");
    expect(listed[0].description).toBe("Pack good");
  });

  test("AC-2 missing SKILL.md is rejected with path under packs/<id>", () => {
    const base = root();
    mkdirSync(join(base, "packs", "no-skill"), { recursive: true });
    const result = validatePack(base, "no-skill");
    expect(result.ok).toBe(false);
    expect(result.errors[0].path).toBe("packs/no-skill/SKILL.md");
    expect(result.errors[0].field).toBeNull();
  });

  test("AC-3 missing name or description reports each field", () => {
    const base = root();
    writePack(base, "missing-fields", "---\ndescription: only description\n---\n");
    const result = validatePack(base, "missing-fields");
    expect(result.ok).toBe(false);
    expect(result.errors.map((e) => e.field)).toContain("name");

    writePack(base, "missing-desc", "---\nname: missing-desc\n---\n");
    const second = validatePack(base, "missing-desc");
    expect(second.errors.map((e) => e.field)).toContain("description");
  });

  test("AC-4 name mismatch, bad kebab-case, or too long is rejected on field name", () => {
    const base = root();
    writePack(base, "wrong-name", goodSkill("other-name"));
    expect(validatePack(base, "wrong-name").errors[0].field).toBe("name");

    const tooLong = "a".repeat(65);
    writePack(base, tooLong, goodSkill(tooLong));
    const result = validatePack(base, tooLong);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === "name")).toBe(true);

    writePack(base, "bad-case", "---\nname: Bad-Case\ndescription: Bad\n---\n");
    const bad = validatePack(base, "bad-case");
    expect(bad.ok).toBe(false);
    expect(bad.errors.some((e) => e.field === "name")).toBe(true);
  });

  test("AC-5 empty or oversized description is rejected on field description", () => {
    const base = root();
    writePack(base, "empty-desc", "---\nname: empty-desc\ndescription: \"\"\n---\n");
    const empty = validatePack(base, "empty-desc");
    expect(empty.ok).toBe(false);
    expect(empty.errors[0].field).toBe("description");

    writePack(base, "long-desc", `---\nname: long-desc\ndescription: ${"x".repeat(1025)}\n---\n`);
    const long = validatePack(base, "long-desc");
    expect(long.ok).toBe(false);
    expect(long.errors[0].field).toBe("description");
  });

  test("AC-6 references file keeps pack valid and changes content_hash", () => {
    const base = root();
    writePack(base, "good", goodSkill("good"), { "references/notes.md": "alpha" });
    const first = listPacks(base)[0].content_hash;
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(listPacks(base)[0].content_hash).toBe(first);
    expect(contentHash(join(base, "packs", "good"))).toBe(first);

    writeFileSync(join(base, "packs", "good", "references", "notes.md"), "beta");
    expect(listPacks(base)[0].content_hash).not.toBe(first);
  });

  test("AC-7 multiple errors are reported in one call", () => {
    const base = root();
    writePack(base, "many-errors", "---\nname: wrong\n---\n");
    const result = validatePack(base, "many-errors");
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });

  test("AC-8 unknown pack id returns ok false and CLI exits 1", () => {
    const base = root();
    const result = validatePack(base, "khong-ton-tai");
    expect(result.ok).toBe(false);
    expect(result.errors[0].path).toBe("packs/khong-ton-tai");
    expect(result.errors[0].field).toBeNull();

    const proc = Bun.spawnSync(["bun", CLI, "pack", "validate", "khong-ton-tai"], { cwd: base });
    expect(proc.exitCode).toBe(1);
    const parsed = JSON.parse(proc.stdout.toString());
    expect(parsed.ok).toBe(false);
  });

  test("AC-9 invalid packs are omitted from listPacks", () => {
    const base = root();
    writePack(base, "good", goodSkill("good"));
    mkdirSync(join(base, "packs", "no-skill"), { recursive: true });
    writePack(base, "bad-name", "---\nname: Nope\ndescription: Bad\n---\n");
    expect(listPacks(base).map((p) => p.id)).toEqual(["good"]);

    const proc = Bun.spawnSync(["bun", CLI, "pack", "list"], { cwd: base });
    expect(proc.exitCode).toBe(0);
    const parsed = JSON.parse(proc.stdout.toString());
    expect(parsed.map((p: { id: string }) => p.id)).toEqual(["good"]);
  });
});
