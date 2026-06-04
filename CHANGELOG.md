# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] — 2026-06-04

### Added

- Hexagonal architecture with clean ports/adapters separation.
- SQLite persistence (`SqliteReminderRepository`) con driver `sqlite3`.
- CLI commands: `create-reminder`, `update-reminder`, `cancel-reminder`, `list-reminders`, `init-db`.
- Scheduler process (`src/worker/scheduler.js`) con dispatch cada 60s.
- Watcher daemon (`scripts/ensure-scheduler.js`) con supervisión mutua.
- Telegram delivery via OpenClaw CLI (`OpenClawTelegramDelivery`).
- Test suite con 8 tests: lifecycle, concurrencia, edge cases de zona horaria y dedupe.
- Scripts operativos: `start-scheduler.sh`, `stop-scheduler.sh`.
- Documentación: SDD, FAQ, operations guide, infrastructure requirements.
- ADRs: project scope, SQLite driver, scheduler-watcher, cron supervision replacement.
- Example deployment guide y plantilla de skill de integración.

[0.1.0]: https://github.com/jcalafatbarcelo/agenda-sentinel/releases/tag/v0.1.0
