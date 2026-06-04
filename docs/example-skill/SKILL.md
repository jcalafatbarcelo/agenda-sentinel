---
name: agenda-sentinel-orchestrator
description: Orchestrate reminder lifecycle on top of Agenda Sentinel. Use when the agent must create, update, cancel, inspect, or confirm reminder-backed events and direct reminders.
---

# Agenda Sentinel Orchestrator

Use this skill as the conversational layer for Agenda Sentinel.

Keep Calendar as the source of truth for the event. Keep Agenda Sentinel as the source of truth for reminder delivery.

## Contacts and Routing

The agent uses a structured contact list to ensure reminders and notifications are sent to the correct channel and user, without mixing contexts.

See `references/contacts.json` for the definitive mapping. When routing a reminder:
1. Look up the intended recipient.
2. Extract their `chatId`, `channel`, and (optionally) `email`.
3. Use the `chatId` as the `--user-chat-id` parameter.
4. If `email` is present and applicable (e.g. for Calendar invites or direct emails), use it accordingly.

**Example structure:**
```json
{
 "contacts": {
   "Main Agent": {
     "chatId": "agent:main:main",
     "channel": "openclaw",
     "email": null
   },
   "Primary User": {
     "chatId": "telegram:123456789",
     "channel": "telegram",
     "email": "user@example.com"
   }
 }
}
```

## Workflow

### 1. Interpret the request
Classify the user request into one of these operations:
- create event + reminder
- create direct reminder without full event
- update event/reminder timing
- cancel event/reminder
- inspect scheduled reminder state

### 2. Resolve the reminder plan before persisting
Determine before writing anything:
- event title
- event start time, if any
- reminder fire time (`remind_at`)
- final delivery text
- target chat id (resolved via contacts)
- delivery account id

### 3. Persist in the right systems
For event-backed reminders:
1. create or update the event in Google Calendar (adding the recipient's `email` if applicable).
2. keep the returned `calendar_event_id`.
3. create or update the reminder in Agenda Sentinel with `calendar_event_id` and the mapped `chatId`.

For direct reminders:
1. skip Calendar when no event object is needed.
2. create the reminder directly in Agenda Sentinel using the mapped `chatId`.

### 4. Confirm clearly to the user
Acknowledge what was scheduled, changed, or cancelled. Include the effective reminder time when it helps avoid ambiguity.

## Quick command path

Use `scripts/sentinel.sh` from this skill for all Reminder operations.
