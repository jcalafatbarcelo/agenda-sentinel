#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_FILE="$ROOT/logs/scheduler.pid"
OUT_FILE="$ROOT/logs/scheduler.out.log"
ERR_FILE="$ROOT/logs/scheduler.err.log"
WATCHER_PID_FILE="$ROOT/logs/watcher.pid"

mkdir -p "$ROOT/logs" "$ROOT/data"

export AGENDA_SENTINEL_DB_PATH="${AGENDA_SENTINEL_DB_PATH:-$ROOT/data/reminders.db}"
export AGENDA_SENTINEL_DELIVERY_LOG="${AGENDA_SENTINEL_DELIVERY_LOG:-$ROOT/logs/delivery.log}"
export AGENDA_SENTINEL_DELIVERY_MODE="${AGENDA_SENTINEL_DELIVERY_MODE:-openclaw-cli}"
export AGENDA_SENTINEL_POLL_MS="${AGENDA_SENTINEL_POLL_MS:-60000}"
export AGENDA_SENTINEL_BATCH_SIZE="${AGENDA_SENTINEL_BATCH_SIZE:-20}"
export AGENDA_SENTINEL_SQLITE_BUSY_TIMEOUT_MS="${AGENDA_SENTINEL_SQLITE_BUSY_TIMEOUT_MS:-5000}"
export AGENDA_SENTINEL_STALE_SENDING_SECONDS="${AGENDA_SENTINEL_STALE_SENDING_SECONDS:-300}"

if [[ -f "$PID_FILE" ]]; then
  OLD_PID="$(cat "$PID_FILE" || true)"
  if [[ -n "${OLD_PID}" ]] && kill -0 "$OLD_PID" 2>/dev/null; then
    echo "Scheduler already running (pid=$OLD_PID)"
    exit 0
  fi
fi

# Start scheduler (it will auto-start the watcher via mutual supervision)
nohup node "$ROOT/src/worker/scheduler.js" >"$OUT_FILE" 2>"$ERR_FILE" &
SCHED_PID=$!
echo "$SCHED_PID" > "$PID_FILE"
echo "Scheduler started (pid=$SCHED_PID)"

# Wait for watcher to appear (scheduler spawns it on startup)
for i in $(seq 1 10); do
  sleep 1
  if [[ -f "$WATCHER_PID_FILE" ]]; then
    WATCHER_PID="$(cat "$WATCHER_PID_FILE" || true)"
    if [[ -n "${WATCHER_PID}" ]] && kill -0 "$WATCHER_PID" 2>/dev/null; then
      echo "Watcher started (pid=$WATCHER_PID)"
      exit 0
    fi
  fi
done

echo "⚠️  Watcher did not start within 10s. Check logs/scheduler.out.log"
