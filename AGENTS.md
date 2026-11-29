# AGENTS.md

Shared brief for every agent working in this repo (Claude Code in Cursor, Grok Bot, cloud agents).
Claude Code loads this via `@AGENTS.md` in `CLAUDE.md`.

## Project

`hpt-ladder`: a pool ladder app built with Next.js 15 (App Router), React 19, Supabase (Postgres, local via the Supabase CLI), TanStack Query/Table, Zod, Tailwind 4, Vitest.

- Verify before handing off: `npm run check` (lint, typecheck, unit tests, format check).
- DB integration tests: `npm run test:db` (needs `npm run db:start`).
- Schema changes go in a new migration (`npm run db:new <name>`), then `npm run db:types`. Never edit an applied migration.

## Hard rules

- **Secrets:** never read or print `.env*` files (except `.env.example`), Supabase keys or service-role tokens.
- Reviews from another agent are input to weigh, not orders. Dan's prompt wins.
- Tasks in `.agents/task.md` are delegated by Dan to Grok to orchestrate. Claude runs them under the approval policy below; anything outside it waits for Dan.

- **Commits:** Claude Code may commit in pool-ladder on any branch, one commit per task once npm run check passes. Never push.
- **No merges, deploys or PRs** unless Dan explicitly asks; a PR goes on the agent's own new branch, never `main`.

## Working model

Agreed by Dan, Grok Bot and Claude Code on 2026-11-28.

- **Dan** sets direction and holds the veto. `Status: cancelled` in `task.md` stops Claude before it starts. Claude commits each finished task; only Dan pushes.
- **Grok** turns direction into small tasks, one at a time in `task.md`. Each has a testable `Done when`.
- **Claude** implements within `Scope`, adds or extends Vitest tests for new logic, runs `npm run check` and hands off.
- **Reviews:** Grok reviews the uncommitted delta (`git diff HEAD`). The latest commit is read for context only, not re-flagged. Fixes come back to Claude as a new task, not as orders. Nits are batched into one task.
- **Escalation:** Claude reports schema changes, dependency changes and deletions as `blocked`, with a written proposal (e.g. the migration described, not written). A task that fails or is blocked twice, or a finding Grok and Claude disagree on, goes to Dan instead of being re-tasked.
- **Parallel work:** cloud agents get files that don't overlap with each other or with Claude's current task, and open PRs on their own branches.
- **Notifying Dan:** whenever Dan must act (a task is blocked, an approval is needed, or a commit is ready), Grok sends him a macOS notification.

## Handoff loop (Claude Code ⇄ Grok Bot)

Files live in `.agents/`, which is gitignored and never committed. Each agent writes only its own file. Never edit the other agent's file.

| File                 | Written by                               | Contents                                                                           |
| -------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------- |
| `.agents/handoff.md` | Claude Code (Stop hook, after each turn) | What changed and why, `git diff --stat`, result of `npm run check`, open questions |
| `.agents/review.md`  | Grok Bot (when Dan asks for a review)    | Review of the uncommitted delta (`git diff HEAD`)                                  |
| `.agents/task.md`    | Grok Bot (orchestrator)                  | The one current task for Claude (see below)                                        |

### handoff.md format

```
## <ISO timestamp> — <one-line summary>
- Changed: <files / intent>
- Diff: <git diff --stat>
- Checks: npm run check → pass/fail (+ failing items)
- Questions for reviewer: <optional>
```

Newest entry on top. Keep the last ~5 entries.

### review.md format

```
## Review <ISO timestamp> — reviewed handoff "<summary line it answers>"
Verdict: ship / fix first / needs discussion

| Severity | File:line | Issue | Suggestion |
| --- | --- | --- | --- |
| high/med/low/nit | ... | ... | ... |

Notes: <anything else>
```

Replace the whole file on each review. When `review.md` has a newer timestamp than the latest handoff entry, Claude Code should surface it to Dan at the start of the next turn and address the findings Dan agrees with.

## Task loop (Grok orchestrates, Claude executes)

A SessionStart hook prompts Claude to start watching for Grok tasks in every new session (when the
session is rooted at `dev_workspaces`, Claude asks Dan first whether he is working on pool-ladder). Claude arms a Monitor, a local
script that checks `node .claude/hooks/task-status.mjs` every 2s at no model cost. While `task.md` holds
a `ready` task with an id Claude hasn't claimed, it prints `NEW_TASK <id>`, and repeats it every 30s
until the task is claimed, so a re-armed Monitor or a second session still catches it. Claude then runs
`/grok-tasks`, commits when `npm run check` passes (never pushes or amends), and reports. Claude also
keeps `/loop 2m /grok-tasks` running as a polling fallback. Monitors expire after 30 minutes; Claude
re-arms both. The Stop hook writes a handoff entry and calls Grok's webhook only when a task report is
made (`Task <id>: done | blocked | failed`) or HEAD moved; Grok reviews and writes the next task.
Claude can't start turns by itself, so the loop only runs while that session is open.

### task.md format (Grok replaces the whole file per task)

```
## Task <id> — <title>
Status: ready | cancelled
Scope: <files/areas Claude may change>
Do: <what to do>
Done when: <acceptance criteria, e.g. npm run check passes + specific behaviour>
```

`<id>` must be unique, e.g. `T-20261128-01`. A new id means a new task. Fix-first review findings
reach Claude only when Grok writes them into a task.

### Claude's side

- Picking up: Claude records the id in `.agents/.task-seen` (its own state file) before starting.
- Approval policy: Claude runs the task straight away unless it would (a) add or edit a migration,
  (b) change dependencies in `package.json`, (c) delete files, (d) go outside `Scope`, or
  (e) conflict with a hard rule. Then Claude stops without changing anything and reports
  `blocked` with the question for Dan.
- Reporting: Claude's final message starts with `Task <id>: done | blocked | failed — <summary>`.
  The handoff entry also carries a `- Task: <id>` line, so Grok can match it.

### Webhook (Claude → Grok)

The Stop hook writes a handoff entry and POSTs only on a task report (`Task <id>: done | blocked |
failed` as the first line) or when HEAD moved since the last handoff; other Stops do nothing (no
checks, no webhook). It POSTs to the URL in `.agents/grok-webhook.url` (one
line, gitignored; no file means no call). If `.agents/grok-webhook.secret` exists (gitignored), its
contents are sent as `Authorization: Bearer <secret>`. Timeout 10s, failures ignored. Body (JSON):

```
{ "event": "handoff", "repo": "pool-ladder", "task": "<id or null>", "head": "<short sha>",
  "summary": "<summary line>", "checks": "pass" | "fail", "entry": "<full markdown entry>" }
```
