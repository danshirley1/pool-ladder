---
description: Pick up and run the current Grok task from pool-ladder/.agents/task.md (triggered by a task.md Monitor, or /loop 2m /grok-tasks)
disable-model-invocation: true
---

You are the executor in pool-ladder's Grok-orchestrated task loop. The protocol and approval policy are in `AGENTS.md` under "Task loop". Read it if it isn't already in context.

`<repo>` is `pool-ladder/` when this session is rooted at dev_workspaces, or `.` when it's rooted in pool-ladder.

1. Run `node <repo>/.claude/hooks/task-status.mjs --claim`.
   - If it prints `"state":"none"`, reply with exactly `No new Grok task.` and stop. Don't run anything else.
2. If it prints `"state":"new"`, read the task text from its output. Check it against the approval policy in AGENTS.md: no migrations, no dependency changes, no deletions, nothing outside `Scope`, no hard-rule conflicts. A migration the task itself explicitly authorizes is not a reason to block.
   - If the task needs any of those, change nothing. Report `blocked` (step 4) with the exact question Dan needs to answer.
3. Otherwise do the task within `Scope`, working from `<repo>`. Run `npm run check` in `<repo>` and fix anything you broke.
   - When it passes, commit to main as AGENTS.md and the task say: one commit, or the commits the task lists, in its order. Stage explicit paths only (never `git add -A`); never commit `docs/proposals/user-management.md`.
   - If `npm run check` fails, don't commit; report `failed`.
   - Never push, deploy, or amend any commit (including one you just made). Never run `npm run build` or `npm run test:db`.
4. Your final message is copied into `.agents/handoff.md` for Grok and sent to Grok's webhook, so write it for Grok as well as Dan:
   - First line: `Task <id>: done | blocked | failed — <one-line summary>`
   - Then: what changed and why, `npm run check` result, anything left open or questions for Grok or Dan.
   - List the commits you made (short sha + subject). If anything is left uncommitted, end with a paste-ready commit message for it.
