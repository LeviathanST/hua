import { homedir } from "node:os";
import { join } from "node:path";

export function resolveDataRoot(): string {
  const override = process.env.HUA_DATA_HOME;
  if (override && override.trim() !== "") return override;
  const xdg = process.env.XDG_DATA_HOME;
  if (xdg && xdg.trim() !== "") return join(xdg, "hua");
  return join(homedir(), ".local", "share", "hua");
}

export function resolveDshHome(): string {
  const override = process.env.HUA_DSH_HOME;
  if (override && override.trim() !== "") return override;
  return join(homedir(), ".dsh");
}

export function knowledgePath(dataRoot: string, agentId: string): string {
  return join(dataRoot, "agents", agentId, "KNOWLEDGE.md");
}
