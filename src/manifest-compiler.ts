import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderDshAgent, validateDshAgent, type AgentSpec } from "./adapters/dsh.ts";
import { validatePack, type ValidationError } from "./pack-store.ts";

export const CANONICAL_TOOLS = [
  "read",
  "glob",
  "grep",
  "edit",
  "shell",
  "skill",
  "subagent",
  "webfetch",
  "websearch",
] as const;

export type CanonicalTool = (typeof CANONICAL_TOOLS)[number];

export interface Manifest {
  id: string;
  description: string;
  prompt: string;
  packs: string[];
  tools: CanonicalTool[];
  model: string;
  context: "isolated" | "session";
}

export interface ValidateAgentResult {
  ok: boolean;
  errors: ValidationError[];
}

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_ID = 64;
const KNOWN_FIELDS = new Set(["id", "description", "prompt", "packs", "tools", "model", "context"]);

function manifestPath(id: string): string {
  return `agents/${id}.yaml`;
}

function parseManifest(root: string, id: string): { ok: true; data: Record<string, unknown> } | { ok: false; errors: ValidationError[] } {
  const rel = manifestPath(id);
  const file = join(root, "agents", `${id}.yaml`);
  if (!existsSync(file)) {
    return { ok: false, errors: [{ path: rel, field: null, message: `manifest ${id} not found` }] };
  }
  let raw: Record<string, unknown>;
  try {
    const parsed = Bun.YAML.parse(readFileSync(file, "utf8"));
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, errors: [{ path: rel, field: null, message: "manifest must be a mapping" }] };
    }
    raw = parsed as Record<string, unknown>;
  } catch (error) {
    return { ok: false, errors: [{ path: rel, field: null, message: `manifest YAML is invalid: ${String(error)}` }] };
  }
  return { ok: true, data: raw };
}

export function validateAgent(root: string, id: string): ValidateAgentResult {
  const rel = manifestPath(id);
  const parsed = parseManifest(root, id);
  if (!parsed.ok) return { ok: false, errors: parsed.errors };
  const data = parsed.data;
  const errors: ValidationError[] = [];

  for (const key of Object.keys(data)) {
    if (!KNOWN_FIELDS.has(key)) {
      errors.push({ path: rel, field: key, message: `unknown field ${key}` });
    }
  }

  if (typeof data.id !== "string" || data.id.length === 0) {
    errors.push({ path: rel, field: "id", message: "id is required" });
  } else if (data.id !== id) {
    errors.push({ path: rel, field: "id", message: `id must equal file name ${id}` });
  } else if (!ID_RE.test(data.id)) {
    errors.push({ path: rel, field: "id", message: "id must be kebab-case" });
  } else if (data.id.length > MAX_ID) {
    errors.push({ path: rel, field: "id", message: `id must be at most ${MAX_ID} characters` });
  }

  if (typeof data.description !== "string" || data.description.trim().length === 0) {
    errors.push({ path: rel, field: "description", message: "description must be non-empty" });
  }

  if (typeof data.prompt !== "string" || data.prompt.trim().length === 0) {
    errors.push({ path: rel, field: "prompt", message: "prompt must be non-empty" });
  }

  if (!Array.isArray(data.packs)) {
    errors.push({ path: rel, field: "packs", message: "packs must be an array" });
  } else {
    for (const pack of data.packs) {
      if (typeof pack !== "string") {
        errors.push({ path: rel, field: "packs", message: "pack id must be a string" });
        continue;
      }
      const packResult = validatePack(root, pack);
      if (!packResult.ok) {
        const first = packResult.errors[0]?.message ?? "invalid pack";
        errors.push({ path: rel, field: "packs", message: `pack ${pack}: ${first}` });
      }
    }
  }

  if (!Array.isArray(data.tools)) {
    errors.push({ path: rel, field: "tools", message: "tools must be an array" });
  } else {
    for (const tool of data.tools) {
      if (typeof tool !== "string" || !(CANONICAL_TOOLS as readonly string[]).includes(tool)) {
        errors.push({ path: rel, field: "tools", message: `unknown tool ${String(tool)}` });
      }
    }
  }

  if (data.model !== undefined) {
    if (typeof data.model !== "string" || data.model.trim().length === 0) {
      errors.push({ path: rel, field: "model", message: "model must be a non-empty string" });
    }
  }

  if (data.context !== undefined) {
    if (data.context !== "isolated" && data.context !== "session") {
      errors.push({ path: rel, field: "context", message: "context must be isolated or session" });
    }
  }

  return { ok: errors.length === 0, errors };
}

export interface CompileResult {
  ok: boolean;
  outputs: string[];
  errors: ValidationError[];
}

export function compileAgent(root: string, id: string, harness: string): CompileResult {
  const loaded = loadManifest(root, id);
  if (!loaded.ok) return { ok: false, outputs: [], errors: loaded.errors };

  const rel = manifestPath(id);
  if (harness !== "dsh") {
    return { ok: false, outputs: [], errors: [{ path: rel, field: null, message: `unknown harness ${harness}` }] };
  }

  const spec: AgentSpec = {
    manifest: loaded.manifest,
    packs: loaded.manifest.packs.map((packId) => ({ id: packId, path: join(root, "packs", packId) })),
  };

  const rendered = renderDshAgent(spec);
  if (!rendered.ok) return { ok: false, outputs: [], errors: rendered.errors };

  const validated = validateDshAgent(spec);
  if (!validated.ok) return { ok: false, outputs: [], errors: validated.errors };

  const outDir = join(root, "out", harness, id);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const outputs: string[] = [];
  for (const file of rendered.files) {
    const dest = join(outDir, file.path);
    mkdirSync(join(dest, ".."), { recursive: true });
    writeFileSync(dest, file.content);
    outputs.push(`out/${harness}/${id}/${file.path}`);
  }
  return { ok: true, outputs, errors: [] };
}

export function loadManifest(root: string, id: string): { ok: true; manifest: Manifest } | { ok: false; errors: ValidationError[] } {
  const result = validateAgent(root, id);
  if (!result.ok) return { ok: false, errors: result.errors };
  const parsed = parseManifest(root, id);
  if (!parsed.ok) return { ok: false, errors: parsed.errors };
  const data = parsed.data;
  return {
    ok: true,
    manifest: {
      id: data.id as string,
      description: data.description as string,
      prompt: data.prompt as string,
      packs: data.packs as string[],
      tools: data.tools as CanonicalTool[],
      model: (data.model as string | undefined) ?? "inherit",
      context: (data.context as "isolated" | "session" | undefined) ?? "isolated",
    },
  };
}
