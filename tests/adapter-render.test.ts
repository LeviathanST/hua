import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GUARD_PATH_PLACEHOLDER, renderDshAgent, type AgentSpec } from "../src/adapters/dsh.ts";
import type { Manifest } from "../src/manifest-compiler.ts";

const roots: string[] = [];

function spec(overrides: Partial<Manifest> = {}, extra: Partial<AgentSpec> = {}): AgentSpec {
  const manifest: Manifest = {
    id: "good",
    description: "Agent",
    prompt: "Rule one\nRule two",
    packs: ["ba-core"],
    tools: ["read", "skill"],
    model: "inherit",
    context: "isolated",
    mcps: [],
    ...overrides,
  };
  const root = mkdtempSync(join(tmpdir(), "hua-render-"));
  roots.push(root);
  return {
    manifest,
    packs: [{ id: "ba-core", path: "/packs/ba-core" }],
    knowledge: null,
    generalSkillsDir: join(root, "skills", "general"),
    platformRoot: root,
    dataRoot: join(root, "data"),
    ...extra,
  };
}

function patch(s: AgentSpec): { patch: string; files: { path: string; content: string }[] } {
  const result = renderDshAgent(s);
  expect(result.ok).toBe(true);
  return { patch: result.files[0].content, files: result.files };
}

afterEach(() => {
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("dsh adapter render", () => {
  test("renders prompt, disables host instructions and scopes tools", () => {
    const { patch: text } = patch(spec({ tools: ["read", "edit", "glob", "grep", "shell", "skill", "subagent"] }));
    expect(text).toContain("personaPrefix: |");
    expect(text).toContain("Rule one");
    expect(text).toContain("includeHarnessIdentity: false");
    expect(text).toContain("- id: agent-instructions\n  disabled: true");
    expect(text).toContain("- id: upstream-skills\n  disabled: true");
    expect(text).toContain("read: true");
    expect(text).toContain("write: true");
    expect(text).toContain("edit: true");
    expect(text).toContain("applyPatch: false");
    expect(text).toContain("includeDefaultRoots: true");
    expect(text).toContain("/packs/ba-core");
    expect(text).toContain("mode: workspace-write");
    expect(text).toContain("additionalWritableRoots: []");
    expect(text).not.toContain("- id: tool-bash\n  disabled: true");
  });

  test("empty tools disable file, search, web and skill plugins", () => {
    const { patch: text } = patch(spec({ tools: [], packs: [] }));
    for (const id of ["tool-fs", "tool-fs-search", "tool-web", "tool-skill", "tool-bash", "tool-subagent"]) {
      expect(text).toContain(`- id: ${id}\n  disabled: true`);
    }
    expect(text).not.toContain("mcp-hua");
  });

  test("read only sets write, edit, applyPatch false", () => {
    const { patch: text } = patch(spec({ tools: ["read"] }));
    expect(text).toContain("read: true");
    expect(text).toContain("write: false");
    expect(text).toContain("edit: false");
    expect(text).toContain("applyPatch: false");
  });

  test("glob without grep returns TOOL_GROUP_LEAK", () => {
    const result = renderDshAgent(spec({ tools: ["glob"] }));
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toContain("TOOL_GROUP_LEAK");
  });

  test("context session returns CONTEXT_UNSUPPORTED", () => {
    const result = renderDshAgent(spec({ context: "session" }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes("CONTEXT_UNSUPPORTED"))).toBe(true);
  });

  test("web tools map to fetch and search flags", () => {
    const { patch: text } = patch(spec({ tools: ["webfetch"] }));
    expect(text).toContain("- id: tool-web");
    expect(text).toContain("fetch: true");
    expect(text).toContain("search: false");
  });

  test("all wildcard mcps leaves tool registry unfiltered", () => {
    const { patch: text } = patch(
      spec({
        tools: ["read"],
        mcps: [{ name: "demo", transport: "stdio", tools: "*", command: "echo" }],
      }),
    );
    expect(text).not.toContain("- id: tool-registry-native");
  });

  test("AC-15 explicit mcps tools restrict native registry allow list", () => {
    const { patch: text } = patch(
      spec({
        tools: ["read", "edit", "skill"],
        mcps: [{ name: "penpot", transport: "stdio", tools: ["design"], command: "penpot-mcp" }],
      }),
    );
    expect(text).toContain("- id: tool-registry-native");
    expect(text).toContain('allow: ["edit","mcp__hua__draft_list","mcp__hua__draft_withdraw","mcp__hua__draft_write","mcp__penpot__design","read","skill","write"]');
    expect(text).not.toContain("mcp__penpot__other");
  });

  test("AC-13 knowledge comes before prompt in personaPrefix", () => {
    const { patch: text } = patch(spec({}, { knowledge: "BASE_KNOWLEDGE" }));
    const knowledgeIndex = text.indexOf("BASE_KNOWLEDGE");
    const promptIndex = text.indexOf("Rule one");
    expect(knowledgeIndex).toBeGreaterThan(-1);
    expect(promptIndex).toBeGreaterThan(knowledgeIndex);
  });

  test("AC-14/17 renders mcps rows, hua mcp row and guard plugin file", () => {
    const { patch: text, files } = patch(
      spec({
        tools: ["read", "edit", "skill"],
        mcps: [
          { name: "penpot", transport: "stdio", tools: ["design"], command: "penpot-mcp", args: ["--stdio"], env: { TOKEN: "x" } },
          { name: "remote", transport: "streamable-http", tools: ["search"], url: "https://example.test/mcp", headers: { Authorization: "Bearer y" } },
        ],
      }),
    );
    expect(text).toContain("- id: mcp-hua");
    expect(text).toContain("HUA_AGENT_ID: \"good\"");
    expect(text).toContain("- id: mcp-penpot");
    expect(text).toContain("serverName: \"penpot\"");
    expect(text).toContain("command: \"penpot-mcp\"");
    expect(text).toContain("args: [\"--stdio\"]");
    expect(text).toContain("- id: mcp-remote");
    expect(text).toContain("url: \"https://example.test/mcp\"");
    expect(text).toContain("- id: tool-registry-native");
    expect(text).toContain("mcp__remote__search");
    expect(text).toContain(GUARD_PATH_PLACEHOLDER);
    const guard = files.find((file) => file.path === "hua-guard.mjs");
    expect(guard).toBeDefined();
    expect(guard!.content).toContain('"penpot":["design"]');
    expect(guard!.content).toContain(".agents\", \"skills\"");
    expect(guard!.content).toContain("mcp__");
  });
});
