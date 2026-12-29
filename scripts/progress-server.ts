import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const PORT = 3090;

interface RunRecord {
  runId: string;
  taskId: string;
  arm: string;
  exitCode: number;
  durationMs: number;
  usage: { inputTokens: number; outputTokens: number } | null;
  checks: { id: string; passed: boolean }[];
  error: { code: string; message: string } | null;
}

function suites() {
  const dir = join(ROOT, "evals", "suites");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".yaml"))
    .sort()
    .map((f) => {
      const data = Bun.YAML.parse(readFileSync(join(dir, f), "utf8")) as {
        id: string;
        tasks: string[];
        arms: { id: string; agent: string }[];
      };
      return { id: data.id, tasks: data.tasks ?? [], arms: data.arms ?? [] };
    });
}

function latestRuns(): RunRecord[] {
  const dir = join(ROOT, "runs");
  if (!existsSync(dir)) return [];
  const records: { file: string; mtime: number; rec: RunRecord }[] = [];
  for (const name of readdirSync(dir)) {
    const file = join(dir, name, "run.json");
    if (!existsSync(file)) continue;
    try {
      const rec = JSON.parse(readFileSync(file, "utf8")) as RunRecord;
      records.push({ file, mtime: statSync(file).mtimeMs, rec });
    } catch {
      // skip malformed partial write
    }
  }
  records.sort((a, b) => a.mtime - b.mtime);
  const latest = new Map<string, RunRecord>();
  for (const { rec } of records) latest.set(`${rec.taskId}::${rec.arm}`, rec);
  return [...latest.values()];
}

function runningDirs(): { name: string; ageSec: number }[] {
  const dir = join(ROOT, "runs");
  if (!existsSync(dir)) return [];
  const now = Date.now();
  const out: { name: string; ageSec: number }[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    if (existsSync(join(full, "run.json"))) continue;
    const ageSec = Math.round((now - statSync(full).mtimeMs) / 1000);
    if (ageSec < 300) out.push({ name, ageSec });
  }
  return out.sort((a, b) => a.ageSec - b.ageSec);
}

function passed(rec: RunRecord): boolean {
  return !rec.error && rec.exitCode === 0 && rec.checks.length > 0 && rec.checks.every((c) => c.passed);
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function runPage(id: string): string | null {
  if (!/^[a-zA-Z0-9._-]+$/.test(id)) return null;
  const dir = join(ROOT, "runs", id);
  const runFile = join(dir, "run.json");
  if (!existsSync(runFile)) return null;
  const rec = JSON.parse(readFileSync(runFile, "utf8")) as RunRecord;
  const answerPath = join(dir, "workspace", "answer.md");
  const answer = existsSync(answerPath) ? readFileSync(answerPath, "utf8") : "(no answer.md)";
  const eventsPath = join(dir, "events.jsonl");
  const events = existsSync(eventsPath) ? readFileSync(eventsPath, "utf8") : "";
  const lastEvents = events.split("\n").filter((l) => l.trim()).slice(-12).join("\n");
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(id)}</title>
<style>:root{color-scheme:dark;--bg:#111;--card:#1b1b1b;--line:#333;--fg:#e8e8e8;--muted:#999}
body{margin:0;padding:24px;background:var(--bg);color:var(--fg);font:13px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace}
a{color:#93c5fd}h1{font-size:16px}pre{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:12px;overflow:auto;white-space:pre-wrap}
section{margin-bottom:18px}</style></head><body>
<p><a href="/">← progress</a></p><h1>${esc(id)}</h1>
<section><h2>run.json</h2><pre>${esc(JSON.stringify(rec, null, 2))}</pre></section>
<section id="answer"><h2>answer.md</h2><pre>${esc(answer)}</pre></section>
<section><h2>events (12 dòng cuối)</h2><pre>${esc(lastEvents)}</pre></section>
</body></html>`;
}

function render(): string {
  const allSuites = suites();
  const runs = latestRuns();
  const byKey = new Map(runs.map((r) => [`${r.taskId}::${r.arm}`, r]));
  const active = runningDirs();

  let html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta http-equiv="refresh" content="3">
<title>hua eval progress</title><style>
:root{color-scheme:dark;--bg:#111;--card:#1b1b1b;--line:#333;--fg:#e8e8e8;--muted:#999;--ok:#4ade80;--bad:#f87171;--run:#facc15}
*{box-sizing:border-box}body{margin:0;padding:24px;background:var(--bg);color:var(--fg);font:14px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace}
h1{font-size:18px;margin:0 0 4px}h2{font-size:15px;margin:24px 0 8px}p.meta{color:var(--muted);margin:0 0 18px}
table{width:100%;border-collapse:collapse;margin-bottom:8px}th,td{border:1px solid var(--line);padding:5px 8px;text-align:left;vertical-align:top}
th{background:#222;color:#bbb;font-weight:600}td.num{text-align:right}.pass{color:var(--ok)}.fail{color:var(--bad)}.running{color:var(--run)}
section{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:12px 14px;margin-bottom:16px}
.sum{color:#bbb;margin:4px 0 10px}.muted{color:var(--muted)}</style></head><body>
<h1>hua eval progress</h1><p class="meta">tự làm mới mỗi 3 giây · ${new Date().toLocaleString("vi-VN")}</p>`;

  if (active.length) {
    html += `<p class="running">đang chạy: ${active.length} run (${esc(active.map((a) => a.name).slice(0, 6).join(", "))}${active.length > 6 ? ", ..." : ""})</p>`;
  }

  for (const suite of allSuites) {
    const rows: string[] = [];
    let done = 0;
    let total = 0;
    let passCount = 0;
    for (const task of suite.tasks) {
      for (const arm of suite.arms) {
        total++;
        const rec = byKey.get(`${task}::${arm.id}`);
        let status = `<span class="muted">pending</span>`;
        let tokens = "";
        let checks = "";
        if (rec) {
          done++;
          const ok = passed(rec);
          if (ok) passCount++;
          status = ok ? `<span class="pass">pass</span>` : `<span class="fail">fail</span>`;
          tokens = rec.usage ? `${rec.usage.inputTokens}/${rec.usage.outputTokens}` : "-";
          const failed = rec.checks.filter((c) => !c.passed).map((c) => c.id);
          checks = failed.length ? `fail: ${esc(failed.join(", "))}` : rec.error ? esc(rec.error.code) : "";
        }
        rows.push(
          `<tr><td>${esc(task)}</td><td>${esc(arm.id)}</td><td>${status}</td><td class="num">${esc(tokens)}</td><td class="num">${rec ? Math.round(rec.durationMs / 1000) + "s" : ""}</td><td>${checks}</td><td>${rec ? `<a href="/run/${encodeURIComponent(rec.runId)}">${esc(rec.runId)}</a>` : ""}</td></tr>`,
        );
      }
    }
    const pct = total ? Math.round((done / total) * 100) : 0;
    html += `<section><h2>${esc(suite.id)}</h2><div class="sum">${done}/${total} run xong (${pct}%) · pass ${passCount} · fail ${done - passCount}</div>
<table><thead><tr><th>task</th><th>arm</th><th>status</th><th>token in/out</th><th>giây</th><th>chi tiết</th><th>run</th></tr></thead><tbody>${rows.join("")}</tbody></table></section>`;
  }

  html += "</body></html>";
  return html;
}

Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/run/")) {
      const page = runPage(decodeURIComponent(url.pathname.slice("/run/".length)));
      if (page === null) return new Response("not found", { status: 404 });
      return new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if (url.pathname === "/api/progress") {
      return Response.json({ suites: suites(), active: runningDirs(), runs: latestRuns() });
    }
    return new Response(render(), { headers: { "content-type": "text/html; charset=utf-8" } });
  },
});
console.log(`progress: http://127.0.0.1:${PORT}/`);
