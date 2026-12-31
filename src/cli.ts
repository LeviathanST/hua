#!/usr/bin/env bun
import { listPacks, validatePack } from "./pack-store.ts";
import { compileAgent, validateAgent } from "./manifest-compiler.ts";
import { runSuite } from "./eval-runner.ts";
import { listGeneralSkills, validateGeneralSkill } from "./skill-store.ts";
import { approveDraft, listDrafts, rejectDraft, type DraftContext } from "./knowledge-drafts.ts";
import { startMcpServer } from "./mcp-server.ts";
import { resolveDataRoot } from "./paths.ts";

function out(value: unknown): void {
  process.stdout.write(JSON.stringify(value, null, 2) + "\n");
}

const [command, subcommand, ...rest] = process.argv.slice(2);

if (command === "pack" && subcommand === "list") {
  out(listPacks(process.cwd()));
  process.exit(0);
}

if (command === "pack" && subcommand === "validate") {
  const id = rest[0];
  if (!id) {
    out({ ok: false, errors: [{ path: "cli", field: null, message: "usage: hua pack validate <pack-id>" }] });
    process.exit(1);
  }
  const result = validatePack(process.cwd(), id);
  out(result);
  process.exit(result.ok ? 0 : 1);
}

if (command === "skill" && subcommand === "list") {
  out(listGeneralSkills(process.cwd()));
  process.exit(0);
}

if (command === "skill" && subcommand === "validate") {
  const id = rest[0];
  if (!id) {
    out({ ok: false, errors: [{ path: "cli", field: null, message: "usage: hua skill validate <skill-id>" }] });
    process.exit(1);
  }
  const result = validateGeneralSkill(process.cwd(), id);
  out(result);
  process.exit(result.ok ? 0 : 1);
}

if (command === "draft") {
  const ctx: DraftContext = {
    huaRoot: process.cwd(),
    dataRoot: resolveDataRoot(),
    workspaceRoot: process.cwd(),
  };
  if (subcommand === "list") {
    out({ ok: true, drafts: listDrafts(ctx) });
    process.exit(0);
  }
  if (subcommand === "approve") {
    const draftPath = rest[0];
    if (!draftPath) {
      out({ ok: false, error: { code: "CLI_USAGE", message: "usage: hua draft approve <draft-path>" } });
      process.exit(1);
    }
    const result = approveDraft(ctx, draftPath);
    out(result);
    process.exit(result.ok ? 0 : 1);
  }
  if (subcommand === "reject") {
    const draftPath = rest[0];
    if (!draftPath) {
      out({ ok: false, error: { code: "CLI_USAGE", message: "usage: hua draft reject <draft-path>" } });
      process.exit(1);
    }
    const result = rejectDraft(ctx, draftPath);
    out(result);
    process.exit(result.ok ? 0 : 1);
  }
}

if (command === "mcp" && subcommand === "serve") {
  startMcpServer();
}

if (command === "agent" && subcommand === "validate") {
  const id = rest[0];
  if (!id) {
    out({ ok: false, errors: [{ path: "cli", field: null, message: "usage: hua agent validate <agent-id>" }] });
    process.exit(1);
  }
  const result = validateAgent(process.cwd(), id);
  out(result);
  process.exit(result.ok ? 0 : 1);
}

if (command === "agent" && subcommand === "compile") {
  const id = rest[0];
  const harnessIndex = rest.indexOf("--harness");
  const harness = harnessIndex >= 0 ? rest[harnessIndex + 1] : undefined;
  if (!id || !harness) {
    out({ ok: false, outputs: [], errors: [{ path: "cli", field: null, message: "usage: hua agent compile <agent-id> --harness <name>" }] });
    process.exit(1);
  }
  const result = compileAgent(process.cwd(), id, harness);
  out(result);
  process.exit(result.ok ? 0 : 1);
}

if (command === "eval" && subcommand === "run") {
  const suiteId = rest[0];
  if (!suiteId) {
    out({ ok: false, reportPath: null, results: [], errors: [{ path: "cli", field: null, message: "usage: hua eval run <suite-id>" }] });
    process.exit(1);
  }
  const result = runSuite(process.cwd(), suiteId);
  out(result);
  process.exit(result.ok ? 0 : 1);
}

if (command === "mcp" && subcommand === "serve") {
  // The MCP server keeps the event loop alive through stdin.
} else {
  out({ ok: false, errors: [{ path: "cli", field: null, message: `unknown command: ${process.argv.slice(2).join(" ")}` }] });
  process.exit(1);
}
