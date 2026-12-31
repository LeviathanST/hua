import { createInterface } from "node:readline";
import { resolveDataRoot } from "./paths.ts";
import {
  draftWithdraw,
  draftWrite,
  listDrafts,
  type DraftContext,
} from "./knowledge-drafts.ts";

const TOOLS = [
  {
    name: "draft_write",
    description:
      "Propose a new content for KNOWLEDGE.md or a skill SKILL.md. Writes a .draft.md file; the real file changes only after human approval.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Target path, for example agents/<id>/KNOWLEDGE.md or .agents/skills/<id>/SKILL.md" },
        content: { type: "string", description: "Full new content of the target file" },
      },
      required: ["path", "content"],
    },
  },
  {
    name: "draft_list",
    description: "List pending drafts that wait for human approval.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "draft_withdraw",
    description: "Remove a pending draft for a target path without changing the target.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "Target path whose draft to remove" } },
      required: ["path"],
    },
  },
];

function serverContext(): DraftContext {
  return {
    huaRoot: process.env.HUA_ROOT ?? process.cwd(),
    dataRoot: process.env.HUA_DATA_HOME && process.env.HUA_DATA_HOME.trim() !== "" ? process.env.HUA_DATA_HOME : resolveDataRoot(),
    workspaceRoot: process.cwd(),
    agentId: process.env.HUA_AGENT_ID,
  };
}

function callTool(name: string, args: Record<string, unknown>, ctx: DraftContext): { ok: boolean; result: unknown } {
  if (name === "draft_write") {
    const result = draftWrite(ctx, { path: String(args.path ?? ""), content: String(args.content ?? "") }, { ownAgentOnly: true });
    return { ok: result.ok, result };
  }
  if (name === "draft_list") {
    const drafts = listDrafts(ctx, { ownAgentOnly: true });
    return { ok: true, result: { ok: true, drafts } };
  }
  if (name === "draft_withdraw") {
    const result = draftWithdraw(ctx, { path: String(args.path ?? "") }, { ownAgentOnly: true });
    return { ok: result.ok, result };
  }
  return { ok: false, result: { ok: false, error: { code: "UNKNOWN_TOOL", message: `unknown tool ${name}` } } };
}

function send(message: unknown): void {
  process.stdout.write(JSON.stringify(message) + "\n");
}

function respond(id: unknown, result: unknown): void {
  send({ jsonrpc: "2.0", id, result });
}

function respondError(id: unknown, code: number, message: string): void {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

export function startMcpServer(): void {
  const ctx = serverContext();
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (trimmed === "") return;
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      return;
    }
    const id = message.id;
    const method = message.method;
    if (typeof method !== "string") return;
    if (method === "notifications/initialized" || method.startsWith("notifications/")) return;
    const params = (message.params ?? {}) as Record<string, unknown>;

    if (method === "initialize") {
      respond(id, {
        protocolVersion: typeof params.protocolVersion === "string" ? params.protocolVersion : "2025-11-25",
        capabilities: { tools: {} },
        serverInfo: { name: "hua", version: "0.1.0" },
      });
      return;
    }
    if (method === "ping") {
      respond(id, {});
      return;
    }
    if (method === "tools/list") {
      respond(id, { tools: TOOLS });
      return;
    }
    if (method === "tools/call") {
      const name = typeof params.name === "string" ? params.name : "";
      const args = params.arguments && typeof params.arguments === "object" ? (params.arguments as Record<string, unknown>) : {};
      const { ok, result } = callTool(name, args, ctx);
      respond(id, {
        content: [{ type: "text", text: JSON.stringify(result) }],
        isError: !ok,
      });
      return;
    }
    if (id !== undefined) respondError(id, -32601, `method not found: ${method}`);
  });
}
