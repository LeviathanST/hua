import { afterEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  approveDraft,
  draftWithdraw,
  draftWrite,
  listDrafts,
  rejectDraft,
  type DraftContext,
} from "../src/knowledge-drafts.ts";

const roots: string[] = [];
const CLI = join(import.meta.dir, "..", "src", "cli.ts");

function setup(): DraftContext {
  const root = mkdtempSync(join(tmpdir(), "hua-draft-"));
  roots.push(root);
  const ctx: DraftContext = {
    huaRoot: join(root, "hua"),
    dataRoot: join(root, "data"),
    workspaceRoot: join(root, "workspace"),
    agentId: "x",
  };
  mkdirSync(join(ctx.huaRoot, "skills", "general"), { recursive: true });
  mkdirSync(join(ctx.huaRoot, "packs"), { recursive: true });
  mkdirSync(ctx.dataRoot, { recursive: true });
  mkdirSync(ctx.workspaceRoot, { recursive: true });
  return ctx;
}

afterEach(() => {
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe("knowledge drafts", () => {
  test("AC-1 draft_write creates draft and leaves target untouched", () => {
    const ctx = setup();
    const result = draftWrite(ctx, { path: "agents/x/KNOWLEDGE.md", content: "NEW_KNOWLEDGE\n" }, { ownAgentOnly: true });
    expect(result).toEqual({ ok: true, target: "agents/x/KNOWLEDGE.md", draft: "agents/x/KNOWLEDGE.draft.md" });
    expect(readFileSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.draft.md"), "utf8")).toBe("NEW_KNOWLEDGE\n");
    expect(existsSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.md"))).toBe(false);
  });

  test("AC-2 disallowed paths are rejected", () => {
    const ctx = setup();
    for (const path of ["agents/x.yaml", "src/a.ts", "agents/other/KNOWLEDGE.md", "../agents/x/KNOWLEDGE.md"]) {
      const result = draftWrite(ctx, { path, content: "x" }, { ownAgentOnly: true });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("DRAFT_TARGET_NOT_ALLOWED");
    }
  });

  test("AC-3 empty content is rejected", () => {
    const ctx = setup();
    const result = draftWrite(ctx, { path: "agents/x/KNOWLEDGE.md", content: "  \n" }, { ownAgentOnly: true });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("DRAFT_EMPTY");
    expect(existsSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.draft.md"))).toBe(false);
  });

  test("AC-4/AC-5 approve replaces target, reject removes draft", () => {
    const ctx = setup();
    mkdirSync(join(ctx.dataRoot, "agents", "x"), { recursive: true });
    writeFileSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.md"), "OLD\n");
    draftWrite(ctx, { path: "agents/x/KNOWLEDGE.md", content: "NEW\n" }, { ownAgentOnly: true });
    const approved = approveDraft(ctx, "agents/x/KNOWLEDGE.draft.md");
    expect(approved.ok).toBe(true);
    expect(readFileSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.md"), "utf8")).toBe("NEW\n");
    expect(existsSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.draft.md"))).toBe(false);

    draftWrite(ctx, { path: "agents/x/KNOWLEDGE.md", content: "REJECTED\n" }, { ownAgentOnly: true });
    const rejected = rejectDraft(ctx, "agents/x/KNOWLEDGE.draft.md");
    expect(rejected.ok).toBe(true);
    expect(readFileSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.md"), "utf8")).toBe("NEW\n");
    expect(existsSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.draft.md"))).toBe(false);
  });

  test("AC-4 approve missing draft is an error", () => {
    const ctx = setup();
    const result = approveDraft(ctx, "agents/x/KNOWLEDGE.draft.md");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("DRAFT_NOT_FOUND");
  });

  test("AC-6 draft_list, AC-7 project skill draft approve creates directories", () => {
    const ctx = setup();
    draftWrite(ctx, { path: "agents/x/KNOWLEDGE.md", content: "K\n" }, { ownAgentOnly: true });
    draftWrite(ctx, { path: ".agents/skills/foo/SKILL.md", content: "S\n" }, { ownAgentOnly: true });
    draftWrite(ctx, { path: "packs/p1/SKILL.md", content: "P\n" }, { ownAgentOnly: true });
    draftWrite(ctx, { path: "agents/other/KNOWLEDGE.md", content: "O\n" }, {});
    const list = listDrafts(ctx, { ownAgentOnly: true });
    expect(list.map((d) => d.target)).toEqual([
      ".agents/skills/foo/SKILL.md",
      "agents/x/KNOWLEDGE.md",
      "packs/p1/SKILL.md",
    ]);

    const approved = approveDraft(ctx, ".agents/skills/foo/SKILL.draft.md");
    expect(approved.ok).toBe(true);
    expect(readFileSync(join(ctx.workspaceRoot, ".agents", "skills", "foo", "SKILL.md"), "utf8")).toBe("S\n");
  });

  test("draft_withdraw removes draft only", () => {
    const ctx = setup();
    draftWrite(ctx, { path: "agents/x/KNOWLEDGE.md", content: "K\n" }, { ownAgentOnly: true });
    const result = draftWithdraw(ctx, { path: "agents/x/KNOWLEDGE.md" }, { ownAgentOnly: true });
    expect(result).toEqual({ ok: true, removed: true });
    expect(existsSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.draft.md"))).toBe(false);
  });

  test("AC-3 CLI draft list/approve/reject", () => {
    const ctx = setup();
    const env = { ...process.env, HUA_DATA_HOME: ctx.dataRoot };
    draftWrite(ctx, { path: "agents/x/KNOWLEDGE.md", content: "CLI_NEW\n" }, { ownAgentOnly: true });

    const listed = spawnSync("bun", [CLI, "draft", "list"], { cwd: ctx.huaRoot, env, encoding: "utf8" });
    expect(listed.status).toBe(0);
    const parsed = JSON.parse(listed.stdout);
    expect(parsed.drafts.map((d: { target: string }) => d.target)).toContain("agents/x/KNOWLEDGE.md");

    const approved = spawnSync("bun", [CLI, "draft", "approve", "agents/x/KNOWLEDGE.draft.md"], {
      cwd: ctx.huaRoot,
      env,
      encoding: "utf8",
    });
    expect(approved.status).toBe(0);
    expect(readFileSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.md"), "utf8")).toBe("CLI_NEW\n");
  });

  test("MCP server exposes draft tools over stdio", () => {
    const ctx = setup();
    const input = [
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25" } }),
      JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
      JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
      JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "draft_write", arguments: { path: "agents/x/KNOWLEDGE.md", content: "FROM_MCP\n" } },
      }),
    ].join("\n") + "\n";

    const proc = spawnSync("bun", [CLI, "mcp", "serve"], {
      cwd: ctx.workspaceRoot,
      env: { ...process.env, HUA_ROOT: ctx.huaRoot, HUA_DATA_HOME: ctx.dataRoot, HUA_AGENT_ID: "x" },
      input,
      encoding: "utf8",
    });
    const lines = proc.stdout.trim().split("\n").map((line) => JSON.parse(line));
    expect(lines[0].result.serverInfo.name).toBe("hua");
    expect(lines[1].result.tools.map((t: { name: string }) => t.name)).toEqual([
      "draft_write",
      "draft_list",
      "draft_withdraw",
    ]);
    expect(JSON.parse(lines[2].result.content[0].text)).toEqual({
      ok: true,
      target: "agents/x/KNOWLEDGE.md",
      draft: "agents/x/KNOWLEDGE.draft.md",
    });
    expect(readFileSync(join(ctx.dataRoot, "agents", "x", "KNOWLEDGE.draft.md"), "utf8")).toBe("FROM_MCP\n");
  });
});
