import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  GUARD_PATH_PLACEHOLDER,
  materializeRenderedFiles,
  renderDshAgent,
  validateDshAgent,
  type AgentSpec,
} from "./adapters/dsh.ts";
import { validatePack, type ValidationError } from "./pack-store.ts";
import { knowledgePath, resolveDataRoot } from "./paths.ts";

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

export interface McpEntry {
  name: string;
  transport: "stdio" | "streamable-http";
  tools: "*" | string[];
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  url?: string;
  headers?: Record<string, string>;
}

export interface Manifest {
  id: string;
  description: string;
  prompt: string;
  packs: string[];
  tools: CanonicalTool[];
  model: string;
  context: "isolated" | "session";
  mcps: McpEntry[];
}

export interface ValidateAgentResult {
  ok: boolean;
  errors: ValidationError[];
}

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_ID = 64;
const KNOWN_FIELDS = new Set(["id", "description", "prompt", "packs", "tools", "model", "context", "mcps"]);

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

function isStringMap(value: unknown): value is Record<string, string> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every((item) => typeof item === "string");
}

function validateMcps(data: Record<string, unknown>, rel: string): ValidationError[] {
  if (data.mcps === undefined) return [];
  if (!Array.isArray(data.mcps)) {
    return [{ path: rel, field: "mcps", message: "mcps must be an array" }];
  }
  const errors: ValidationError[] = [];
  const names = new Set<string>();
  let hasWildcardTools = false;
  let hasExplicitTools = false;
  const push = (index: number, message: string): void => {
    errors.push({ path: rel, field: "mcps", message: `mcps[${index}]: ${message}` });
  };

  data.mcps.forEach((raw, index) => {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      push(index, "entry must be a mapping");
      return;
    }
    const entry = raw as Record<string, unknown>;
    const transport = entry.transport;
    if (typeof entry.name !== "string" || entry.name.length === 0) {
      push(index, "name is required");
    } else if (!ID_RE.test(entry.name)) {
      push(index, `name must be kebab-case: ${entry.name}`);
    } else if (entry.name.length > 32) {
      push(index, `name must be at most 32 characters: ${entry.name}`);
    } else if (names.has(entry.name)) {
      push(index, `duplicate name: ${entry.name}`);
    } else {
      names.add(entry.name);
    }

    if (transport !== "stdio" && transport !== "streamable-http") {
      push(index, "transport must be stdio or streamable-http");
      return;
    }

    const common = new Set(["name", "transport", "tools"]);
    const allowed = transport === "stdio" ? new Set(["command", "args", "env", "cwd"]) : new Set(["url", "headers"]);
    for (const key of Object.keys(entry)) {
      if (!common.has(key) && !allowed.has(key)) push(index, `unknown field ${key}`);
    }

    if (entry.tools !== undefined) {
      if (typeof entry.tools === "string") {
        if (entry.tools !== "*") push(index, "tools string must be *");
        else hasWildcardTools = true;
      } else if (Array.isArray(entry.tools)) {
        hasExplicitTools = true;
        if (entry.tools.length === 0) push(index, "tools must not be empty");
        else if (entry.tools.some((tool) => typeof tool !== "string" || tool.trim().length === 0)) {
          push(index, "tools entries must be non-empty strings");
        }
      } else {
        push(index, "tools must be * or an array of strings");
      }
    } else {
      hasWildcardTools = true;
    }

    if (transport === "stdio") {
      if (typeof entry.command !== "string" || entry.command.trim().length === 0) {
        push(index, "command is required for stdio");
      }
      if (entry.args !== undefined) {
        if (!Array.isArray(entry.args) || entry.args.some((arg) => typeof arg !== "string")) {
          push(index, "args must be an array of strings");
        }
      }
      if (entry.env !== undefined && !isStringMap(entry.env)) {
        push(index, "env must be a string map");
      }
      if (entry.cwd !== undefined && typeof entry.cwd !== "string") {
        push(index, "cwd must be a string");
      }
    } else {
      if (typeof entry.url !== "string" || !(entry.url.startsWith("http://") || entry.url.startsWith("https://"))) {
        push(index, "url must start with http:// or https://");
      }
      if (entry.headers !== undefined && !isStringMap(entry.headers)) {
        push(index, "headers must be a string map");
      }
    }
  });

  if (hasWildcardTools && hasExplicitTools) {
    errors.push({
      path: rel,
      field: "mcps",
      message: "mcps: tools \"*\" cannot be mixed with explicit tools arrays; list tools explicitly for every entry or use \"*\" for all",
    });
  }

  return errors;
}

function validateKnowledge(root: string, id: string): ValidationError[] {
  const file = knowledgePath(resolveDataRoot(), id);
  if (!existsSync(file)) return [];
  const rel = `agents/${id}/KNOWLEDGE.md`;
  try {
    const text = readFileSync(file, "utf8");
    if (text.trim().length === 0) {
      return [{ path: rel, field: null, message: "KNOWLEDGE.md must not be empty" }];
    }
    return [];
  } catch (error) {
    return [{ path: rel, field: null, message: `cannot read KNOWLEDGE.md: ${String(error)}` }];
  }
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

  errors.push(...validateMcps(data, rel));
  if (typeof data.id === "string" && data.id === id && ID_RE.test(data.id)) {
    errors.push(...validateKnowledge(root, id));
  }

  return { ok: errors.length === 0, errors };
}

export interface CompileResult {
  ok: boolean;
  outputs: string[];
  errors: ValidationError[];
}

export function buildAgentSpec(root: string, manifest: Manifest): AgentSpec {
  const dataRoot = resolveDataRoot();
  const knowledgeFile = knowledgePath(dataRoot, manifest.id);
  const knowledge = existsSync(knowledgeFile) ? readFileSync(knowledgeFile, "utf8") : null;
  return {
    manifest,
    packs: manifest.packs.map((packId) => ({ id: packId, path: join(root, "packs", packId) })),
    knowledge,
    generalSkillsDir: join(root, "skills", "general"),
    platformRoot: root,
    dataRoot,
  };
}

export function compileAgent(root: string, id: string, harness: string): CompileResult {
  const loaded = loadManifest(root, id);
  if (!loaded.ok) return { ok: false, outputs: [], errors: loaded.errors };

  const rel = manifestPath(id);
  if (harness !== "dsh") {
    return { ok: false, outputs: [], errors: [{ path: rel, field: null, message: `unknown harness ${harness}` }] };
  }

  const spec = buildAgentSpec(root, loaded.manifest);

  const rendered = renderDshAgent(spec);
  if (!rendered.ok) return { ok: false, outputs: [], errors: rendered.errors };

  const validated = validateDshAgent(spec);
  if (!validated.ok) return { ok: false, outputs: [], errors: validated.errors };

  const outDir = join(root, "out", harness, id);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const files = materializeRenderedFiles(rendered.files, join(outDir, "hua-guard.mjs"));
  const outputs: string[] = [];
  for (const file of files) {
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
  const mcpsRaw = Array.isArray(data.mcps) ? (data.mcps as Record<string, unknown>[]) : [];
  const mcps: McpEntry[] = mcpsRaw.map((entry) => {
    const transport = entry.transport as "stdio" | "streamable-http";
    const normalized: McpEntry = {
      name: entry.name as string,
      transport,
      tools: (entry.tools === undefined ? "*" : (entry.tools as "*" | string[])),
    };
    for (const key of ["command", "cwd", "url"] as const) {
      if (typeof entry[key] === "string") normalized[key] = entry[key] as string;
    }
    if (Array.isArray(entry.args)) normalized.args = entry.args as string[];
    if (entry.env && typeof entry.env === "object") normalized.env = entry.env as Record<string, string>;
    if (entry.headers && typeof entry.headers === "object") normalized.headers = entry.headers as Record<string, string>;
    return normalized;
  });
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
      mcps,
    },
  };
}
