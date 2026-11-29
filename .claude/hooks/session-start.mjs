#!/usr/bin/env node
// SessionStart hook: tells Claude to start the Grok task watcher (Monitor) and the /loop fallback.
//   node session-start.mjs        -> session rooted in pool-ladder: start watching straight away
//   node session-start.mjs --ask  -> session rooted elsewhere (dev_workspaces): ask Dan first
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hooks = dirname(fileURLToPath(import.meta.url));
const ask = process.argv.includes("--ask");
const r = spawnSync("node", [join(hooks, "task-status.mjs")], { encoding: "utf8", timeout: 5000 });
let pending = null;
try {
  const s = JSON.parse(r.stdout || "{}");
  if (s.state === "new") pending = s.id;
} catch {
  // ignore
}

const watch = `start the Monitor tool with command \`bash "${join(hooks, "task-watch.sh")}"\`, description "new ready Grok task in pool-ladder/.agents/task.md", timeout_ms 1800000. On each NEW_TASK event, follow the /grok-tasks procedure (pool-ladder/.claude/commands/grok-tasks.md). When the Monitor expires, re-arm it the same way. Also run \`/loop 2m /grok-tasks\` as the polling fallback, and re-arm it too if it stops. (The watcher repeats NEW_TASK every 30s until a task is claimed, so a re-armed Monitor still catches a task it missed.)`;
const pendingLine = pending
  ? `A Grok task is already waiting: ${pending}. After starting the Monitor, run it via the /grok-tasks procedure.`
  : "No Grok task is waiting right now.";

const context = ask
  ? `pool-ladder Grok task loop (from the workspace SessionStart hook). Before anything else in your first reply, use AskUserQuestion to ask Dan: "Are you working on pool-ladder this session? If so I'll watch for Grok tasks." (options: "Yes, watch for Grok tasks" / "No, other repo"). If yes: ${watch} ${pendingLine} If no: don't start the watcher or /loop, or run tasks; Dan can say "watch for Grok tasks" later. Then carry on with Dan's actual message.`
  : `pool-ladder Grok task loop (SessionStart hook). At the start of your first reply, ${watch} ${pendingLine} Tell Dan in one line that you're watching for Grok tasks, then carry on with his message.`;

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context },
  }),
);
