#!/bin/bash
# Monitor script: prints "NEW_TASK <id>" once per new ready task in .agents/task.md.
# Local polling every 2s; no model cost. Run via Claude Code's Monitor tool.
S="$(cd "$(dirname "$0")" && pwd)/task-status.mjs"
last=""
while true; do
  out=$(node "$S" 2>/dev/null || true)
  case "$out" in
    *'"state":"new"'*)
      id=$(printf '%s' "$out" | sed -E 's/.*"id":"([^"]+)".*/\1/')
      if [ "$id" != "$last" ]; then
        echo "NEW_TASK $id"
        last=$id
      fi
      ;;
  esac
  sleep 2
done
