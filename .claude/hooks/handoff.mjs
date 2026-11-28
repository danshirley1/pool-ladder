#!/usr/bin/env node
// Stop hook: writes .agents/handoff.md for Grok to review.
// Input (stdin): Claude Code Stop hook JSON. Never fails the turn.
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const sh = (cmd, timeout = 60_000) => {
  try {
    return execSync(cmd, { cwd: root, encoding: "utf8", timeout, stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (e) {
    return { failed: true, out: `${e.stdout ?? ""}${e.stderr ?? ""}`.trim() };
  }
};

function lastAssistantText(input) {
  if (typeof input.last_assistant_message === "string" && input.last_assistant_message.trim()) {
    return input.last_assistant_message.trim();
  }
  if (!input.transcript_path || !existsSync(input.transcript_path)) return "(not available)";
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
  return "(not available)";
}

function check(name, cmd) {
  const r = sh(cmd, 180_000);
  if (typeof r === "string") return `- ${name}: pass`;
  const tail = r.out.split("\n").slice(-15).join("\n");
  return `- ${name}: **FAIL**\n\n\`\`\`\n${tail}\n\`\`\``;
}

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  // no input
}

const status = sh("git status --short");
const stat = sh("git diff HEAD --stat");
const branch = sh("git rev-parse --abbrev-ref HEAD");
const asText = (r) => (typeof r === "string" ? r : r.out) || "(none)";

const doc = `# Claude Code handoff

_Written automatically when Claude Code finishes a turn. Overwritten each turn._

- Time: ${new Date().toISOString()}
- Session: ${input.session_id ?? "unknown"}
- Branch: ${asText(branch)}

## Claude's last message

${lastAssistantText(input)}

## Working tree (\`git status --short\`)

\`\`\`
${asText(status)}
\`\`\`

## Diff vs HEAD (\`git diff HEAD --stat\`)

\`\`\`
${asText(stat)}
\`\`\`

## Checks

${check("lint", "npm run --silent lint")}
${check("typecheck", "npm run --silent typecheck")}
${check("unit tests", "npm run --silent test")}

_DB integration tests (\`npm run test:db\`) are not run here because they wipe local data._

## For the reviewer

Read the full diff with \`git diff HEAD\`. Write feedback to \`.agents/review.md\`;
Claude Code sees it on the user's next prompt.
`;

mkdirSync(join(root, ".agents"), { recursive: true });
writeFileSync(join(root, ".agents", "handoff.md"), doc);
