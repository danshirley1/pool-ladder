#!/bin/bash
# Monitor script: prints "NEW_TASK <id>" when .agents/task.md holds a ready task Claude hasn't
# claimed, then again every 30s until it is claimed (so a re-armed Monitor or a second session
# still hears about it). Prints nothing when there's no new task. Local polling every 2s; no model
# cost. Run via Claude Code's Monitor tool.
S="$(cd "$(dirname "$0")" && pwd)/task-status.mjs"
REPEAT=30
last=""
last_at=0
while true; do
  out=$(node "$S" 2>/dev/null || true)
  case "$out" in
    *'"state":"new"'*)
      id=$(printf '%s' "$out" | sed -E 's/.*"id":"([^"]+)".*/\1/')
      now=$(date +%s)
      if [ "$id" != "$last" ] || [ $((now - last_at)) -ge $REPEAT ]; then
        echo "NEW_TASK $id"
        last=$id
        last_at=$now
      fi
      ;;
    *)
      last=""
      last_at=0
      ;;
  esac
  sleep 2
done
