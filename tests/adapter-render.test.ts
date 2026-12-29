import { describe, expect, test } from "bun:test";
import { renderDshAgent, type AgentSpec } from "../src/adapters/dsh.ts";
import type { Manifest } from "../src/manifest-compiler.ts";

function spec(overrides: Partial<Manifest> = {}): AgentSpec {
  const manifest: Manifest = {
    id: "good",
    description: "Agent",
    prompt: "Rule one\nRule two",
    packs: ["ba-core"],
    tools: ["read", "skill"],
    model: "inherit",
    context: "isolated",
    ...overrides,
  };
  return { manifest, packs: [{ id: "ba-core", path: "/packs/ba-core" }] };
}

function patch(s: AgentSpec): string {
  const result = renderDshAgent(s);
  expect(result.ok).toBe(true);
  return result.files[0].content;
}

describe("dsh adapter render", () => {
  test("renders prompt, disables host instructions and scopes tools", () => {
    const text = patch(spec({ tools: ["read", "edit", "glob", "grep", "shell", "skill", "subagent"] }));
    expect(text).toContain("personaPrefix: |");
    expect(text).toContain("Rule one");
    expect(text).toContain("includeHarnessIdentity: false");
    expect(text).toContain("- id: agent-instructions\n  disabled: true");
    expect(text).toContain("- id: upstream-skills\n  disabled: true");
    expect(text).toContain("read: true");
    expect(text).toContain("write: true");
    expect(text).toContain("edit: true");
    expect(text).toContain("applyPatch: false");
    expect(text).toContain("includeDefaultRoots: false");
    expect(text).toContain("/packs/ba-core");
    expect(text).not.toContain("- id: tool-bash\n  disabled: true");
  });

  test("empty tools disable file, search, web and skill plugins", () => {
    const text = patch(spec({ tools: [], packs: [] }));
    for (const id of ["tool-fs", "tool-fs-search", "tool-web", "tool-skill", "tool-bash", "tool-subagent"]) {
      expect(text).toContain(`- id: ${id}\n  disabled: true`);
    }
  });

  test("read only sets write, edit, applyPatch false", () => {
    const text = patch(spec({ tools: ["read"] }));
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
    const text = patch(spec({ tools: ["webfetch"] }));
    expect(text).toContain("- id: tool-web");
    expect(text).toContain("fetch: true");
    expect(text).toContain("search: false");
  });
});
