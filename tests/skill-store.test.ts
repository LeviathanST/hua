import { afterEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listGeneralSkills, validateGeneralSkill } from "../src/skill-store.ts";

const roots: string[] = [];

function setup(): string {
  const dir = mkdtempSync(join(tmpdir(), "hua-skill-"));
  roots.push(dir);
  mkdirSync(join(dir, "skills", "general"), { recursive: true });
  return dir;
}

function writeSkill(base: string, id: string, frontmatter: string): void {
  const dir = join(base, "skills", "general", id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), `---\n${frontmatter}\n---\nBody\n`);
}

afterEach(() => {
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("general skill store", () => {
  test("AC-1 valid general skill is listed and validated", () => {
    const base = setup();
    writeSkill(base, "good", "name: good\ndescription: Good skill");
    expect(validateGeneralSkill(base, "good")).toEqual({ ok: true, errors: [] });
    expect(listGeneralSkills(base)).toEqual([{ id: "good", description: "Good skill" }]);
  });

  test("AC-2 missing file or bad frontmatter is rejected", () => {
    const base = setup();
    expect(validateGeneralSkill(base, "missing").ok).toBe(false);
    mkdirSync(join(base, "skills", "general", "no-skill"), { recursive: true });
    expect(validateGeneralSkill(base, "no-skill").ok).toBe(false);

    writeSkill(base, "bad-name", "name: other\ndescription: Bad");
    const badName = validateGeneralSkill(base, "bad-name");
    expect(badName.ok).toBe(false);
    expect(badName.errors.some((e) => e.field === "name")).toBe(true);

    writeSkill(base, "missing-fields", "name: missing-fields");
    const missing = validateGeneralSkill(base, "missing-fields");
    expect(missing.ok).toBe(false);
    expect(missing.errors.some((e) => e.field === "description")).toBe(true);
  });

  test("invalid general skills are excluded from list", () => {
    const base = setup();
    writeSkill(base, "good", "name: good\ndescription: Good");
    writeSkill(base, "bad", "name: other\ndescription: Bad");
    expect(listGeneralSkills(base).map((s) => s.id)).toEqual(["good"]);
  });

  test("repo general skills are valid", () => {
    const root = join(import.meta.dir, "..");
    const skills = listGeneralSkills(root);
    expect(skills.map((s) => s.id)).toEqual(["ask-proactive", "experience-obtain", "self-acknowledge"]);
  });
});
