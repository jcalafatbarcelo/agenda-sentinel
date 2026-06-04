---
name: agenda-sentinel-orchestrator
description: Orchestrate reminder lifecycle on top of Agenda Sentinel. Use when the agent must create, update, cancel, inspect, or confirm reminder-backed events and direct reminders, especially when the user asks for reminders like "avísame 30 min antes", moves an event, cancels it, or needs to know whether a reminder is scheduled.
---

# Agenda Sentinel Orchestrator

Use this skill as the conversational layer for Agenda Sentinel.

Keep Calendar as the source of truth for the event. Keep Agenda Sentinel as the source of truth for reminder delivery.

## Workflow

### 1. Interpret the request
Classify the user request into one of these operations:
- create event + reminder
- create direct reminder without full event
- update event/reminder timing
- cancel event/reminder
- inspect scheduled reminder state

If date, time, timezone, or reminder offset is missing, ask only for the missing field.

### 2. Resolve the reminder plan before persisting
Determine before writing anything:
- event title
- event start time, if any
- reminder fire time (`remind_at`)
- final delivery text
- target chat id
- delivery account id

For Telegram delivery, default `account_id` to your agent's account ID unless there is a specific reason to use another account.

Do not leave reminder timing to the worker. Persist the exact `remind_at` up front.

### 3. Persist in the right systems
For event-backed reminders:
1. create or update the event in Google Calendar
2. keep the returned `calendar_event_id`
3. create or update the reminder in Agenda Sentinel

For direct reminders:
1. skip Calendar when no event object is needed
2. create the reminder directly in Agenda Sentinel

### 4. Confirm clearly to the user
Acknowledge what was scheduled, changed, or cancelled.
Include the effective reminder time when it helps avoid ambiguity.

## Confirmation style

Default to short, natural confirmations.
Do not dump raw technical fields unless the user explicitly asks for them or debugging is clearly needed.

Preferred default patterns:
- create: `Hecho, ya te avisaré a las 19:30.`
- create with event context: `Perfecto, te lo dejo en agenda y te aviso 30 min antes.`
- update: `Listo, te avisaré con la nueva hora.`
- cancel: `Hecho, ya no te lo recordaré.`
- inspect: `Sí, lo tienes programado para las 19:30.`

Avoid by default:
- reminder ids
- raw chat ids
- internal status labels like `pending`
- repeated summaries of the same action
- duplicated confirmations

Use technical detail only when:
- the user asks for debug info
- persistence failed and the exact failure matters
- an operator needs the reminder id for repair work

If persistence succeeds, send one user-facing confirmation only.
Do not send both a natural confirmation and a technical recap.

## Operational rules

- Do not rely on periodic prompt logic to decide whether to notify.
- Do not store critical reminder state in ad hoc notes or JSON outside Agenda Sentinel.
- Do not mark a reminder as scheduled unless it has been persisted successfully.
- When an event moves, update both Calendar and Agenda Sentinel.
- When an event is cancelled, cancel pending reminders tied to that event.
- When inspecting state, prefer Agenda Sentinel over memory or chat history.
- For direct reminder tests or simple reminders, do not force a Calendar write if no event object is needed.
- When the user asks to validate the system, prefer the shortest path that proves the target behavior.

## Quick command path

Use `scripts/sentinel.sh` from this skill for all Reminder operations.

Common actions:
- create: `scripts/sentinel.sh create ... --account-id my-agent`
- update: `scripts/sentinel.sh update ...`
- cancel: `scripts/sentinel.sh cancel --id <id>`
- list: `scripts/sentinel.sh list --status pending`
- dispatch once: `scripts/sentinel.sh dispatch`

Read these references when needed:
- `references/interaction-model.md` for end-to-end system behavior
- `references/cli-contract.md` for command examples and field mapping
