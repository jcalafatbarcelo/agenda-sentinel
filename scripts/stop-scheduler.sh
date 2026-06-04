#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_FILE="$ROOT/logs/scheduler.pid"
WATCHER_PID_FILE="$ROOT/logs/watcher.pid"

# Stop watcher first so it doesn't restart the scheduler
if [[ -f "$WATCHER_PID_FILE" ]]; then
  WATCHER_PID="$(cat "$WATCHER_PID_FILE" || true)"
  if [[ -n "${WATCHER_PID}" ]] && kill -0 "$WATCHER_PID" 2>/dev/null; then
    kill "$WATCHER_PID"
    echo "Watcher stopped (pid=$WATCHER_PID)"
  fi
  rm -f "$WATCHER_PID_FILE"
fi

# Stop scheduler
if [[ ! -f "$PID_FILE" ]]; then
  echo "Scheduler is not running (no pid file)"
  exit 0
fi

PID="$(cat "$PID_FILE" || true)"
if [[ -z "${PID}" ]]; then
  rm -f "$PID_FILE"
  echo "Removed empty pid file"
  exit 0
fi

if kill -0 "$PID" 2>/dev/null; then
  kill "$PID"
  sleep 1
fi

rm -f "$PID_FILE"
echo "Scheduler stopped"
