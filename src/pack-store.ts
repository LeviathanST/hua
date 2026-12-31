import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export interface ValidationError {
  path: string;
  field: string | null;
  message: string;
}

export interface PackRecord {
  id: string;
  description: string;
  content_hash: string;
}

export interface ValidateResult {
  ok: boolean;
  errors: ValidationError[];
}

const PACK_ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_ID = 64;
const MAX_DESCRIPTION = 1024;

function packDir(root: string, id: string): string {
  return join(root, "packs", id);
}

export function frontmatter(text: string): { ok: true; data: Record<string, unknown> } | { ok: false; message: string } {
  const lines = text.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") {
    return { ok: false, message: "SKILL.md must start with YAML frontmatter" };
  }
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) {
    return { ok: false, message: "SKILL.md frontmatter is not closed with ---" };
  }
  const raw = lines.slice(1, end).join("\n");
  try {
    const parsed = Bun.YAML.parse(raw);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, message: "frontmatter must be a mapping" };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch (error) {
    return { ok: false, message: `frontmatter YAML is invalid: ${String(error)}` };
  }
}

export function validateFrontmatter(id: string, data: Record<string, unknown>, path = `packs/${id}/SKILL.md`): ValidationError[] {
  const errors: ValidationError[] = [];

  if (typeof data.name !== "string" || data.name.length === 0) {
    errors.push({ path, field: "name", message: "name is required" });
  } else if (data.name !== id) {
    errors.push({ path, field: "name", message: `name must equal pack id ${id}` });
  } else if (!PACK_ID_RE.test(data.name)) {
    errors.push({ path, field: "name", message: "name must be kebab-case" });
  } else if (data.name.length > MAX_ID) {
    errors.push({ path, field: "name", message: `name must be at most ${MAX_ID} characters` });
  }

  if (typeof data.description !== "string") {
    errors.push({ path, field: "description", message: "description is required" });
  } else if (data.description.trim().length === 0) {
    errors.push({ path, field: "description", message: "description must not be empty" });
  } else if (data.description.length > MAX_DESCRIPTION) {
    errors.push({ path, field: "description", message: `description must be at most ${MAX_DESCRIPTION} characters` });
  }

  return errors;
}

export function validatePack(root: string, id: string): ValidateResult {
  const dir = packDir(root, id);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    return { ok: false, errors: [{ path: `packs/${id}`, field: null, message: `pack ${id} not found` }] };
  }

  const skill = join(dir, "SKILL.md");
  if (!existsSync(skill) || !statSync(skill).isFile()) {
    return { ok: false, errors: [{ path: `packs/${id}/SKILL.md`, field: null, message: "missing SKILL.md" }] };
  }

  let text: string;
  try {
    text = readFileSync(skill, "utf8");
  } catch (error) {
    return { ok: false, errors: [{ path: `packs/${id}/SKILL.md`, field: null, message: String(error) }] };
  }

  const fm = frontmatter(text);
  if (!fm.ok) {
    return { ok: false, errors: [{ path: `packs/${id}/SKILL.md`, field: null, message: fm.message }] };
  }

  const errors = validateFrontmatter(id, fm.data);
  return { ok: errors.length === 0, errors };
}

function walkFiles(dir: string, base: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, base));
    } else if (entry.isFile()) {
      out.push(relative(base, full).split(sep).join("/"));
    }
  }
  return out;
}

export function contentHash(dir: string): string {
  const hash = createHash("sha256");
  const files = walkFiles(dir, dir).sort();
  for (const rel of files) {
    hash.update(rel);
    hash.update("\0");
    hash.update(readFileSync(join(dir, rel)));
    hash.update("\0");
  }
  return hash.digest("hex");
}

export function listPacks(root: string): PackRecord[] {
  const rootDir = join(root, "packs");
  if (!existsSync(rootDir) || !statSync(rootDir).isDirectory()) return [];

  const records: PackRecord[] = [];
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const id = entry.name;
    const result = validatePack(root, id);
    if (!result.ok) continue;
    const dir = join(rootDir, id);
    const fm = frontmatter(readFileSync(join(dir, "SKILL.md"), "utf8"));
    if (!fm.ok) continue;
    const description = String(fm.data.description);
    records.push({ id, description, content_hash: contentHash(dir) });
  }
  return records.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
