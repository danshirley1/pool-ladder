---
description: Pick up and run the current Grok task from pool-ladder/.agents/task.md (triggered by a task.md Monitor, or /loop 2m /grok-tasks)
disable-model-invocation: true
---

You are the executor in pool-ladder's Grok-orchestrated task loop. The protocol and approval policy are in `AGENTS.md` under "Task loop". Read it if it isn't already in context.

`<repo>` is `pool-ladder/` when this session is rooted at dev_workspaces, or `.` when it's rooted in pool-ladder.

1. Run `node <repo>/.claude/hooks/task-status.mjs --claim`.
   - If it prints `"state":"none"`, reply with exactly `No new Grok task.` and stop. Don't run anything else.
2. If it prints `"state":"new"`, read the task text from its output. Check it against the approval policy in AGENTS.md: no migrations, no dependency changes, no deletions, nothing outside `Scope`, no hard-rule conflicts.
   - If the task needs any of those, change nothing. Report `blocked` (step 4) with the exact question Dan needs to answer.
3. Otherwise do the task within `Scope`, working from `<repo>`. Run `npm run check` in `<repo>` before finishing and fix anything you broke. Never commit, push or deploy.
4. Your final message is copied into `.agents/handoff.md` for Grok and sent to Grok's webhook, so write it for Grok as well as Dan:
   - First line: `Task <id>: done | blocked | failed — <one-line summary>`
   - Then: what changed and why, `npm run check` result, anything left open or questions for Grok or Dan.
   - End with the paste-ready commit message for the whole uncommitted delta, as the repo rules require.
