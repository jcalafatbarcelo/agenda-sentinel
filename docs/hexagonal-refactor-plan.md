# Agenda Sentinel Hexagonal Refactor Plan

**Status: COMPLETED (2026-06-01)**

> Este documento describe el plan de refactorización que ya se ha ejecutado.
> La arquitectura actual del proyecto sigue este diseño.
> Ver ADR-0002 para el registro de decisión de la migración SQLite.

Refactor `Agenda Sentinel` toward a hexagonal architecture before continuing the persistent external executor work.

The target is:

- domain and use cases isolated from infrastructure
- infrastructure hidden behind explicit ports
- CLI, scheduler, SQLite, and Telegram/OpenClaw wired as adapters
- external execution of `dispatch` able to invoke one application use case without pulling in direct infrastructure dependencies

## Current Assessment

The current codebase is functional but not hexagonal.

Main gaps:

- commands and workers call persistence directly
- SQLite access is coupled to the `sqlite3` binary in `src/store/db.js`
- reminder persistence logic lives mixed with SQL concerns in `src/store/reminders.js`
- Telegram/OpenClaw delivery is coupled inside `src/integrations/telegram.js`
- there is no explicit domain model or application layer
- scheduler concerns are mixed with process spawning details

## Target Structure

Suggested structure:

```text
src/
  domain/
    entities/
      Reminder.js
    value-objects/
      ReminderStatus.js
      ReminderSchedule.js
    services/
      ReminderPolicy.js
  application/
    ports/
      ReminderRepository.js
      ReminderDeliveryPort.js
      ClockPort.js
      LoggerPort.js
    use-cases/
      CreateReminder.js
      UpdateReminder.js
      CancelReminder.js
      ListReminders.js
      DispatchDueReminders.js
      InitReminderStore.js
  infrastructure/
    persistence/
      sqlite/
        SqliteCli.js
        SqliteReminderRepository.js
        schema.js
    delivery/
      openclaw/
        OpenClawTelegramDelivery.js
    time/
      SystemClock.js
    logging/
      ConsoleLogger.js
    scheduler/
      IntervalScheduler.js
  adapters/
    cli/
      commands/
        create-reminder.js
        update-reminder.js
        cancel-reminder.js
        list-reminders.js
        init-db.js
        dispatch-reminders.js
        scheduler.js
      shared/
        cli.js
    composition/
      buildApplication.js
```

## Ports

Minimum ports to define first:

### `ReminderRepository`

Responsibilities:

- initialize store
- create reminder
- update reminder
- cancel reminder
- list reminders
- claim due reminders
- mark sent
- mark failed
- get by id
- get by dedupe key
- requeue stale sending reminders

### `ReminderDeliveryPort`

Responsibilities:

- deliver one reminder

Return shape should be infrastructure-agnostic, for example:

```js
{
  ok: true,
  provider: 'openclaw',
  channel: 'telegram',
  externalId: '1054',
  raw: '...'
}
```

### `ClockPort`

Responsibilities:

- `nowIso()`

This keeps dispatch and stale requeue logic deterministic in tests.

### `LoggerPort`

Optional in phase 1, but useful for scheduler and dispatch orchestration.

## Use Cases

### `CreateReminder`

Input:

- title
- messageText
- remindAt
- userChatId
- optional eventStartAt
- optional calendarEventId
- optional accountId
- optional channel
- optional maxRetries

Responsibilities:

- validate input
- compute dedupe key
- persist through repository

### `UpdateReminder`

Responsibilities:

- validate patch
- rebuild dedupe key when needed
- delegate persistence to repository

### `CancelReminder`

Responsibilities:

- cancel reminder via repository

### `ListReminders`

Responsibilities:

- query repository with filters

### `DispatchDueReminders`

Responsibilities:

- get current time from `ClockPort`
- claim due reminders from repository
- deliver each reminder through `ReminderDeliveryPort`
- mark as sent or failed through repository
- return a result summary

This is the key use case for the external persistent executor.

### `InitReminderStore`

Responsibilities:

- initialize persistence through repository

## Domain Boundaries

The domain should not know:

- SQL
- `sqlite3`
- `openclaw`
- CLI parsing
- process spawning
- filesystem log paths

The domain/application may know:

- reminder lifecycle
- retry policy
- due reminder dispatch policy
- dedupe rules
- state transitions

## Migration Strategy

Refactor in small steps without breaking current commands.

### Phase 1: Introduce application layer without changing behavior

1. create `application/ports`
2. create `application/use-cases`
3. move orchestration logic from command/worker files into use cases
4. keep current `store` and `integrations` files as temporary adapters

Result:

- same behavior
- clearer seam for later refactor

### Phase 2: Introduce infrastructure adapters explicitly

1. move `store/db.js` and `store/reminders.js` into `infrastructure/persistence/sqlite`
2. move `integrations/telegram.js` into `infrastructure/delivery/openclaw`
3. rename them around port implementations, not generic helpers
4. add `buildApplication.js` composition root

Result:

- dependencies become directional
- commands stop importing infrastructure directly

### Phase 3: Introduce domain objects and policies

1. define `Reminder` entity or factory
2. define reminder status transitions
3. extract dedupe and retry policy into domain services/value objects

Result:

- business rules stop living in SQL-oriented modules

### Phase 4: Replace current entrypoints with adapters

1. convert existing command scripts into thin CLI adapters
2. convert `dispatch-reminders.js` into adapter that calls `DispatchDueReminders`
3. convert `scheduler.js` into adapter that invokes the dispatch entrypoint

Result:

- entrypoints become very small and testable

### Phase 5: Add external executor

Only after the hexagonal boundary is in place:

1. choose persistent runtime for minute-based execution
2. make it call the dispatch CLI adapter or a dedicated Node entrypoint
3. keep it outside OpenClaw agent turns

Result:

- operational stability improves without contaminating domain/application code

## Recommended File Moves

Immediate low-risk moves after phase 1:

- `src/lib/cli.js` -> `src/adapters/cli/shared/cli.js`
- `src/commands/*.js` -> `src/adapters/cli/commands/*.js`
- `src/worker/*.js` -> `src/adapters/cli/commands/*.js` or `src/adapters/runtime/*.js`
- `src/store/db.js` -> `src/infrastructure/persistence/sqlite/SqliteCli.js`
- `src/store/reminders.js` -> `src/infrastructure/persistence/sqlite/SqliteReminderRepository.js`
- `src/integrations/telegram.js` -> `src/infrastructure/delivery/openclaw/OpenClawTelegramDelivery.js`

## Test Strategy

Current tests are integration-heavy and exercise the CLI scripts directly.

That coverage is still useful, but the refactor should add:

- use case tests with fake repository and fake delivery
- repository adapter integration tests
- delivery adapter integration tests where possible
- one thin smoke test per CLI adapter

Recommended split:

- `test/application/*.test.js`
- `test/infrastructure/*.test.js`
- `test/adapters/*.test.js`

## Risks

Main risks of continuing without refactor:

- the external executor will harden the wrong abstraction boundary
- more scheduler logic will leak into command and infrastructure code
- tests will stay too coupled to current CLI behavior
- replacing SQLite CLI or OpenClaw delivery later will be more expensive

Main risks of over-refactoring:

- long freeze in delivery improvements
- accidental behavior changes in reminder lifecycle

Mitigation:

- keep migration incremental
- preserve existing command contract while moving internals
- verify behavior with current integration tests after each phase

## Recommendation

Proceed with a directed incremental refactor before implementing the final persistent executor.

Recommended order:

1. create ports and use cases
2. convert current commands/workers into thin adapters
3. formalize SQLite and OpenClaw delivery as infrastructure adapters
4. then design and attach the external persistent executor

This keeps the hexagonal requirement real instead of cosmetic.
