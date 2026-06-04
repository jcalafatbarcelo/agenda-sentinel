# Environment specification (current runtime)

This file reflects the actual runtime configuration used by Agenda Sentinel.

## Core variables

### `AGENDA_SENTINEL_DB_PATH`
Path to the SQLite database file.

Example:
```bash
AGENDA_SENTINEL_DB_PATH=/opt/agenda-sentinel/data/reminders.db
```

### `AGENDA_SENTINEL_DELIVERY_LOG`
Path to the delivery log file.

Example:
```bash
AGENDA_SENTINEL_DELIVERY_LOG=/opt/agenda-sentinel/logs/delivery.log
```

### `AGENDA_SENTINEL_DELIVERY_MODE`
Delivery backend mode:
- `log`: only write delivery attempts to log (safe for testing)
- `openclaw-cli`: send real messages via `openclaw` CLI

Example:
```bash
AGENDA_SENTINEL_DELIVERY_MODE=log
```

## Scheduler and dispatch tuning

### `AGENDA_SENTINEL_POLL_MS`
Scheduler interval in milliseconds.
Default: `60000`.

### `AGENDA_SENTINEL_BATCH_SIZE`
Maximum reminders processed per dispatch tick.
Default: `20`.

### `AGENDA_SENTINEL_SQLITE_BUSY_TIMEOUT_MS`
SQLite busy timeout in milliseconds.
Default: `5000`.

### `AGENDA_SENTINEL_STALE_SENDING_SECONDS`
Seconds before a reminder stuck in `sending` can be re-queued.
Default: `300`.

## Watcher notification

### `AGENDA_SENTINEL_NOTIFY_CHAT`
Telegram chat ID for watcher crash notifications.
No default — if unset, notifications are silently disabled.

Example: `telegram:123456789`

### `AGENDA_SENTINEL_NOTIFY_ACCOUNT`
OpenClaw account ID for watcher notifications (optional).

## Notes

- `start-scheduler.sh` fills in all variables with sensible defaults.
  The only variable that typically needs to be set explicitly in Docker or your
  environment is `AGENDA_SENTINEL_NOTIFY_CHAT`.
- Agenda Sentinel uses SQLite through npm package `sqlite3` at runtime.
  System `sqlite3` CLI is not required for normal operation.
- For `openclaw-cli` mode, `openclaw` must be installed and authenticated.
- Keep secrets and environment-specific values outside Git.
