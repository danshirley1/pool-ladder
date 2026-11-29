#!/usr/bin/env node
// Stop hook: prepends an entry to .agents/handoff.md (format defined in AGENTS.md)
// for Grok to review, then calls Grok's webhook if .agents/grok-webhook.url exists.
// Only acts when the last message is a task report ("Task <id>: done|blocked|failed")
// or HEAD moved since the last handoff; other Stops (mid-task, idle /loop ticks) do
// nothing, so no checks run and Grok isn't woken. Also skips when neither the working
// tree, HEAD nor the current task changed since the last handoff.
// Input (stdin): Claude Code Stop hook JSON. Never fails the turn.
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const dir = join(root, ".agents");
const handoffPath = join(dir, "handoff.md");
const lastPath = join(dir, ".handoff-last");
const headPath = join(dir, ".handoff-head");
const taskSeenPath = join(dir, ".task-seen");
const webhookPath = join(dir, "grok-webhook.url");
const webhookSecretPath = join(dir, "grok-webhook.secret");
const KEEP = 5;
const HEADER =
  "# Claude Code handoff\n\n_Newest entry on top. Written by the Stop hook; see AGENTS.md._\n";

const sh = (cmd, timeout = 60_000) => {
  try {
    return {
      ok: true,
      out: execSync(cmd, {
        cwd: root,
        encoding: "utf8",
        timeout,
        stdio: ["ignore", "pipe", "pipe"],
      }).trim(),
    };
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ""}${e.stderr ?? ""}`.trim() };
  }
};

function lastAssistantText(input) {
  if (typeof input.last_assistant_message === "string" && input.last_assistant_message.trim()) {
    return input.last_assistant_message.trim();
  }
  if (!input.transcript_path || !existsSync(input.transcript_path)) return "";
  const lines = readFileSync(input.transcript_path, "utf8").trim().split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const entry = JSON.parse(lines[i]);
      if (entry.type !== "assistant" || entry.isSidechain) continue;
      const text = (entry.message?.content ?? [])
        .filter((c) => c.type === "text")
        .map((c) => c.text)
        .join("\n")
        .trim();
      if (text) return text;
    } catch {
      // skip malformed line
    }
  }
  return "";
}

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  // no input
}

// Skip if neither the working tree nor the current task changed since the last
// handoff (e.g. a Q&A-only turn or an idle /loop tick).
const status = sh("git status --short --untracked-files=all").out;
const task = existsSync(taskSeenPath) ? readFileSync(taskSeenPath, "utf8").trim() : "";
const head = sh("git rev-parse --short HEAD").out;
const fingerprint = createHash("sha256")
  .update(status)
  .update(sh("git diff HEAD").out)
  .update(task)
  .update(head)
  .digest("hex");
const lastSeen = existsSync(lastPath) ? readFileSync(lastPath, "utf8").trim() : "";
if ((!status && !task) || fingerprint === lastSeen) process.exit(0);

const message = lastAssistantText(input);
const firstLine = (message.split("\n").find((l) => l.trim()) ?? "").replace(/^[#>*\-\s]+/, "");
const isReport = /^Task\s+\S+?:\s*\**\s*(done|blocked|failed)\b/i.test(
  firstLine.replace(/[*`]/g, ""),
);
const lastHead = existsSync(headPath) ? readFileSync(headPath, "utf8").trim() : "";
const headMoved = !!head && !!lastHead && head !== lastHead;
// First run with no recorded HEAD: record it, act only on a report.
if (!lastHead && head) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(headPath, head);
}
if (!isReport && !headMoved) process.exit(0);

const summary =
  (message.split("\n").find((l) => l.trim()) ?? "")
    .replace(/^[#>*\-\s]+/, "")
    .replace(/[*`]/g, "")
    .slice(0, 100) || "(no summary)";

const checks = [
  ["lint", "npm run --silent lint"],
  ["typecheck", "npm run --silent typecheck"],
  ["test", "npm run --silent test"],
  ["format:check", "npm run --silent format:check"],
].map(([name, cmd]) => ({ name, ...sh(cmd, 180_000) }));
const failed = checks.filter((c) => !c.ok);
const checkLine = failed.length
  ? `npm run check → fail (${failed.map((c) => c.name).join(", ")})`
  : "npm run check → pass";
const failDetail = failed
  .map(
    (c) =>
      `\n  <details><summary>${c.name}</summary>\n\n  \`\`\`\n${c.out.split("\n").slice(-15).join("\n")}\n  \`\`\`\n  </details>`,
  )
  .join("");

const changed = status
  .split("\n")
  .map((l) => l.trim())
  .join(", ");
const stat = sh("git diff HEAD --stat").out || "(tracked files unchanged; see untracked above)";
const branch = sh("git rev-parse --abbrev-ref HEAD").out;
const quoted = message
  ? message
      .split("\n")
      .map((l) => `> ${l}`)
      .join("\n")
  : "> (not available)";

const commits = lastHead && headMoved ? sh(`git log --oneline ${lastHead}..HEAD`).out : "";
const entry = `## ${new Date().toISOString()} — ${summary}
- Task: ${task || "none"}
- Branch: ${branch}
- Head: ${head}${
  commits
    ? `\n- Commits since last handoff:\n${commits
        .split("\n")
        .map((l) => `  - ${l}`)
        .join("\n")}`
    : ""
}
- Changed: ${changed}
- Diff:
  \`\`\`
${stat}
  \`\`\`
- Checks: ${checkLine}${failDetail}
- Questions for reviewer: see Claude's message below

<details><summary>Claude's last message</summary>

${quoted}

</details>
`;

// Keep the newest KEEP entries (entries start with "## ").
const prev = existsSync(handoffPath) ? readFileSync(handoffPath, "utf8") : "";
const prevEntries = prev
  .split(/^(?=## \d{4}-)/m)
  .filter((s) => /^## \d{4}-/.test(s))
  .map((s) => s.trimEnd() + "\n");
const entries = [entry, ...prevEntries].slice(0, KEEP);

mkdirSync(dir, { recursive: true });
writeFileSync(handoffPath, `${HEADER}\n${entries.join("\n")}`);
writeFileSync(lastPath, fingerprint);
if (head) writeFileSync(headPath, head);

// Wake Grok. URL lives in a gitignored file; failures never affect the turn.
const url = existsSync(webhookPath) ? readFileSync(webhookPath, "utf8").trim() : "";
const secret = existsSync(webhookSecretPath) ? readFileSync(webhookSecretPath, "utf8").trim() : "";
if (/^https:\/\//.test(url)) {
  try {
    await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(secret ? { authorization: `Bearer ${secret}` } : {}),
      },
      body: JSON.stringify({
        event: "handoff",
        repo: "pool-ladder",
        task: task || null,
        head: head || null,
        summary,
        checks: failed.length ? "fail" : "pass",
        entry,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // ignore
  }
}
