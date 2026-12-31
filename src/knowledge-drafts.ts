import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface DraftContext {
  huaRoot: string;
  dataRoot: string;
  workspaceRoot: string;
  agentId?: string;
}

export interface ResolvedTarget {
  target: string;
  draft: string;
  absTarget: string;
  absDraft: string;
}

export interface DraftError {
  code: string;
  message: string;
}

export interface DraftEntry {
  target: string;
  draft: string;
}

const ID = "[a-z0-9]+(?:-[a-z0-9]+)*";

function cleanRel(path: string): string | null {
  if (typeof path !== "string" || path.length === 0) return null;
  if (path.startsWith("/") || path.includes("\\")) return null;
  const parts = path.split("/");
  if (parts.some((part) => part === "" || part === "." || part === "..")) return null;
  return parts.join("/");
}

export function resolveTarget(
  path: string,
  ctx: DraftContext,
  opts: { ownAgentOnly?: boolean } = {},
): ResolvedTarget | null {
  const rel = cleanRel(path);
  if (rel === null || !rel.endsWith(".md") || rel.endsWith(".draft.md")) return null;

  let base: string | null = null;
  const agentMatch = new RegExp(`^agents/(${ID})/KNOWLEDGE\\.md$`).exec(rel);
  if (agentMatch) {
    if (opts.ownAgentOnly && ctx.agentId !== undefined && agentMatch[1] !== ctx.agentId) return null;
    if (opts.ownAgentOnly && ctx.agentId === undefined) return null;
    base = ctx.dataRoot;
  } else {
    const skillMatch =
      new RegExp(`^skills/general/(${ID})/SKILL\\.md$`).exec(rel) ??
      new RegExp(`^packs/(${ID})/SKILL\\.md$`).exec(rel);
    if (skillMatch) base = ctx.huaRoot;
    else if (new RegExp(`^\\.agents/skills/(${ID})/SKILL\\.md$`).test(rel)) base = ctx.workspaceRoot;
  }

  if (base === null) return null;
  const draft = rel.replace(/\.md$/, ".draft.md");
  return {
    target: rel,
    draft,
    absTarget: join(base, rel),
    absDraft: join(base, draft),
  };
}

function resolveDraft(path: string, ctx: DraftContext): ResolvedTarget | null {
  const rel = cleanRel(path);
  if (rel === null || !rel.endsWith(".draft.md")) return null;
  const targetRel = rel.replace(/\.draft\.md$/, ".md");
  const resolved = resolveTarget(targetRel, ctx, { ownAgentOnly: false });
  if (resolved === null || resolved.draft !== rel) return null;
  return resolved;
}

export function draftWrite(
  ctx: DraftContext,
  input: { path: string; content: string },
  opts: { ownAgentOnly?: boolean } = {},
): { ok: true; target: string; draft: string } | { ok: false; error: DraftError } {
  if (typeof input?.content !== "string" || input.content.trim().length === 0) {
    return { ok: false, error: { code: "DRAFT_EMPTY", message: "draft content must be non-empty" } };
  }
  const resolved = resolveTarget(input?.path, ctx, opts);
  if (resolved === null) {
    return { ok: false, error: { code: "DRAFT_TARGET_NOT_ALLOWED", message: `target not allowed: ${String(input?.path)}` } };
  }
  mkdirSync(dirname(resolved.absDraft), { recursive: true });
  writeFileSync(resolved.absDraft, input.content);
  return { ok: true, target: resolved.target, draft: resolved.draft };
}

export function draftWithdraw(
  ctx: DraftContext,
  input: { path: string },
  opts: { ownAgentOnly?: boolean } = {},
): { ok: true; removed: boolean } | { ok: false; error: DraftError } {
  const resolved = resolveTarget(input?.path, ctx, opts);
  if (resolved === null) {
    return { ok: false, error: { code: "DRAFT_TARGET_NOT_ALLOWED", message: `target not allowed: ${String(input?.path)}` } };
  }
  const exists = existsSync(resolved.absDraft);
  if (exists) rmSync(resolved.absDraft, { force: true });
  return { ok: true, removed: exists };
}

function listAt(base: string, relTarget: string, out: DraftEntry[]): void {
  const absTarget = join(base, relTarget);
  const draftRel = relTarget.replace(/\.md$/, ".draft.md");
  if (existsSync(join(base, draftRel))) out.push({ target: relTarget, draft: draftRel });
}

function listSkillDirs(base: string, prefix: string, out: DraftEntry[]): void {
  const dir = join(base, prefix);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    listAt(base, `${prefix}/${entry.name}/SKILL.md`, out);
  }
}

export function listDrafts(
  ctx: DraftContext,
  opts: { ownAgentOnly?: boolean } = {},
): DraftEntry[] {
  const out: DraftEntry[] = [];
  const agentsDir = join(ctx.dataRoot, "agents");
  if (existsSync(agentsDir) && statSync(agentsDir).isDirectory()) {
    for (const entry of readdirSync(agentsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (opts.ownAgentOnly && ctx.agentId !== undefined && entry.name !== ctx.agentId) continue;
      listAt(ctx.dataRoot, `agents/${entry.name}/KNOWLEDGE.md`, out);
    }
  }
  listSkillDirs(ctx.huaRoot, "skills/general", out);
  listSkillDirs(ctx.huaRoot, "packs", out);
  listSkillDirs(ctx.workspaceRoot, ".agents/skills", out);
  return out.sort((a, b) => (a.target < b.target ? -1 : a.target > b.target ? 1 : 0));
}

export function approveDraft(
  ctx: DraftContext,
  draftPath: string,
): { ok: true; target: string; draft: string } | { ok: false; error: DraftError } {
  const resolved = resolveDraft(draftPath, ctx);
  if (resolved === null) {
    return { ok: false, error: { code: "DRAFT_TARGET_NOT_ALLOWED", message: `draft path not allowed: ${String(draftPath)}` } };
  }
  if (!existsSync(resolved.absDraft)) {
    return { ok: false, error: { code: "DRAFT_NOT_FOUND", message: `draft not found: ${resolved.draft}` } };
  }
  const content = readFileSync(resolved.absDraft, "utf8");
  mkdirSync(dirname(resolved.absTarget), { recursive: true });
  writeFileSync(resolved.absTarget, content);
  rmSync(resolved.absDraft, { force: true });
  return { ok: true, target: resolved.target, draft: resolved.draft };
}

export function rejectDraft(
  ctx: DraftContext,
  draftPath: string,
): { ok: true; removed: true; target: string; draft: string } | { ok: false; error: DraftError } {
  const resolved = resolveDraft(draftPath, ctx);
  if (resolved === null) {
    return { ok: false, error: { code: "DRAFT_TARGET_NOT_ALLOWED", message: `draft path not allowed: ${String(draftPath)}` } };
  }
  if (!existsSync(resolved.absDraft)) {
    return { ok: false, error: { code: "DRAFT_NOT_FOUND", message: `draft not found: ${resolved.draft}` } };
  }
  rmSync(resolved.absDraft, { force: true });
  return { ok: true, removed: true, target: resolved.target, draft: resolved.draft };
}
