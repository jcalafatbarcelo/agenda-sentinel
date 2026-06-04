# CLI contract

## Wrapper

Run all local reminder actions through:

```bash
skills/agenda-sentinel-orchestrator/scripts/sentinel.sh <action> [args...]
```

The wrapper resolves the repo root automatically and then calls the Agenda Sentinel npm scripts.

## Actions

### init-db
```bash
skills/agenda-sentinel-orchestrator/scripts/sentinel.sh init-db
```

### create
```bash
skills/agenda-sentinel-orchestrator/scripts/sentinel.sh create \
  --title "Partido del Mallorca" \
  --message-text "Recordatorio: Partido del Mallorca en Son Moix a las 19:00" \
  --remind-at "2026-04-22T18:30:00+02:00" \
  --event-start-at "2026-04-22T19:00:00+02:00" \
  --user-chat-id "telegram:CHAT_ID" \
  --account-id "my-agent" \
  --calendar-event-id "google-event-id"
```

### update
```bash
skills/agenda-sentinel-orchestrator/scripts/sentinel.sh update \
  --id "reminder-id" \
  --remind-at "2026-04-22T18:45:00+02:00"
```

### cancel
```bash
skills/agenda-sentinel-orchestrator/scripts/sentinel.sh cancel --id "reminder-id"
```

### list
```bash
skills/agenda-sentinel-orchestrator/scripts/sentinel.sh list --status pending --limit 20
```

### dispatch once
```bash
skills/agenda-sentinel-orchestrator/scripts/sentinel.sh dispatch
```

### run scheduler
```bash
skills/agenda-sentinel-orchestrator/scripts/sentinel.sh scheduler
```

## Field mapping

### User request to Sentinel fields
- event title → `--title`
- final reminder text → `--message-text`
- reminder fire time → `--remind-at`
- event start time → `--event-start-at`
- target Telegram chat → `--user-chat-id`
- sender account → `--account-id`
- Google event id → `--calendar-event-id`

## Notes

- Use ISO datetime with offset whenever possible.
- Store the final delivery text before dispatch time.
- Keep `user_chat_id` stable so delivery remains deterministic.
- Do not rely on ambiguous local fallbacks for the destination chat: pass `--user-chat-id` explicitly or ensure the wrapper resolves it to the real target chat for the current deployment.
