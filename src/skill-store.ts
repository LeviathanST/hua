import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { frontmatter, validateFrontmatter, type ValidationError, type ValidateResult } from "./pack-store.ts";

export interface SkillRecord {
  id: string;
  description: string;
}

function generalDir(root: string, id: string): string {
  return join(root, "skills", "general", id);
}

export function validateGeneralSkill(root: string, id: string): ValidateResult {
  const dir = generalDir(root, id);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    return { ok: false, errors: [{ path: `skills/general/${id}`, field: null, message: `general skill ${id} not found` }] };
  }

  const skill = join(dir, "SKILL.md");
  const relPath = `skills/general/${id}/SKILL.md`;
  if (!existsSync(skill) || !statSync(skill).isFile()) {
    return { ok: false, errors: [{ path: relPath, field: null, message: "missing SKILL.md" }] };
  }

  let text: string;
  try {
    text = readFileSync(skill, "utf8");
  } catch (error) {
    return { ok: false, errors: [{ path: relPath, field: null, message: String(error) }] };
  }

  const fm = frontmatter(text);
  if (!fm.ok) {
    return { ok: false, errors: [{ path: relPath, field: null, message: fm.message }] };
  }

  const errors: ValidationError[] = validateFrontmatter(id, fm.data, relPath);
  return { ok: errors.length === 0, errors };
}

export function listGeneralSkills(root: string): SkillRecord[] {
  const rootDir = join(root, "skills", "general");
  if (!existsSync(rootDir) || !statSync(rootDir).isDirectory()) return [];

  const records: SkillRecord[] = [];
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const id = entry.name;
    const result = validateGeneralSkill(root, id);
    if (!result.ok) continue;
    const fm = frontmatter(readFileSync(join(generalDir(root, id), "SKILL.md"), "utf8"));
    if (!fm.ok) continue;
    records.push({ id, description: String(fm.data.description) });
  }
  return records.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
