# Interaction model

## Roles

### The agent
Responsibility:
- understand the user's request
- ask for missing timing details only when necessary
- create or update the Google Calendar event when applicable
- call Agenda Sentinel to persist the reminder
- confirm the result to the user

### Google Calendar
Responsibility:
- hold the calendar event
- return `calendar_event_id`
- remain the agenda source of truth for the event object

### Agenda Sentinel
Responsibility:
- persist reminder state in SQLite
- schedule deterministic delivery
- dispatch the reminder through Telegram
- record sent, failed, cancelled, and pending states

## End-to-end flows

### Create event + reminder
1. User asks for an event with a reminder.
2. The agent resolves title, event time, and reminder offset.
3. The agent creates the event in Calendar.
4. The agent creates the reminder in Agenda Sentinel with `calendar_event_id`.
5. Scheduler dispatches at `remind_at`.

### Create direct reminder
1. User asks for a reminder not requiring a formal event.
2. The agent resolves title, reminder time, and message text.
3. The agent creates the reminder directly in Agenda Sentinel.
4. Scheduler dispatches at `remind_at`.

### Update event or reminder
1. User changes the event time or reminder offset.
2. The agent updates the Calendar event if one exists.
3. The agent updates the corresponding reminder in Agenda Sentinel.
4. Future delivery uses the new persisted time.

### Cancel
1. User cancels the event or reminder.
2. The agent cancels the Calendar event if relevant.
3. The agent cancels pending reminders in Agenda Sentinel.
4. Scheduler no longer dispatches them.

## Source of truth rules

- Event data belongs primarily to Calendar.
- Reminder delivery state belongs primarily to Agenda Sentinel.
- Chat memory is not a reliable reminder registry.
- The worker must never recalculate the business intent of the reminder.

## Failure model

If Calendar succeeds but Sentinel fails:
- do not claim the reminder is active
- tell the user the event exists but the reminder still needs repair

If Sentinel succeeds but Calendar fails for an event-backed request:
- avoid leaving an inconsistent final state
- either abort before creating the reminder or explicitly repair/cancel the partial write

## Minimal field contract

For reliable operation, The agent should know or derive:
- `title`
- `message_text`
- `remind_at`
- `user_chat_id`
- `account_id`
- `calendar_event_id` when the reminder is tied to an event
- `event_start_at` when relevant
