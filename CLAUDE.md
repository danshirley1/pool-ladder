@AGENTS.md

## Claude Code specifics

- `.claude/hooks/handoff.mjs` (Stop hook) prepends an entry to `.agents/handoff.md` after any turn that changed the working tree. Don't hand-edit that file.
- `.claude/hooks/review-inject.mjs` (UserPromptSubmit hook) injects `.agents/review.md` into context once whenever it changes. When it appears, open your reply by summarising Grok's verdict and saying which findings you agree with, then act only on those Dan agrees with.
- `.claude/hooks/session-start.mjs` (SessionStart hook) tells you to start the Grok task Monitor (`.claude/hooks/task-watch.sh`) at the start of a session and to run any waiting task via `/grok-tasks`.

In pool-ladder/ Claude may commit on any branch after npm run check passes. Never push.
