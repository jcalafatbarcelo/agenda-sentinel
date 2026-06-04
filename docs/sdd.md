# Software Design Description (SDD)

## 1. Overview

### 1.1 Purpose
Agenda Sentinel es un subsistema de recordatorios fiable para el agente conversacional. Su objetivo es desacoplar la interpretación conversacional de la ejecución real de recordatorios, usando Google Calendar como fuente de verdad de agenda y una cola interna determinista para la entrega por Telegram.

### 1.2 Problem statement
La solución actual guarda eventos en Calendar, pero los recordatorios por Telegram dependen de lógica frágil, estado artesanal y ejecuciones agénticas periódicas. Esto provoca fallos de entrega, duplicados y dificultad para auditar qué ocurrió.

### 1.3 Goals
- entregar recordatorios por Telegram en el momento correcto
- evitar duplicados
- soportar reintentos ante errores transitorios
- mantener trazabilidad operativa
- coexistir con Google Calendar sin sustituirlo como agenda principal

### 1.4 Non-goals
- sustituir Google Calendar como sistema de agenda completo
- construir una app visual completa en esta primera fase
- soportar todos los canales de mensajería desde el día uno
- resolver tareas complejas de workflow más allá de recordatorios y notificaciones simples

## 2. Context and scope

### 2.1 System context
Componentes implicados:
- El agente como capa conversacional
- Google Calendar como fuente de verdad del evento
- Agenda Sentinel como motor interno de reminders
- Telegram como canal de entrega
- OpenClaw como entorno de ejecución e integración

### 2.2 Scope of MVP
El MVP cubre:
- creación de eventos en Calendar desde el agente
- creación de uno o varios reminders internos asociados
- edición y cancelación de reminders cuando cambia el evento
- worker periódico que envía recordatorios vencidos
- trazabilidad mínima de estado

## 3. Functional requirements

### FR-1 Create reminder-backed event
Cuando el usuario pida un evento o recordatorio, el agente debe poder:
- interpretar fecha, hora y margen de aviso
- crear el evento en Calendar cuando aplique
- crear al menos un reminder interno asociado

### FR-2 Support direct reminders
El sistema debe permitir recordatorios sin evento completo, por ejemplo: "recuérdame llamar a Joan mañana a las 18:00".

### FR-3 Deterministic scheduling
El momento exacto del envío debe quedar persistido como `remind_at` al crear o editar el reminder. El worker no debe decidir en tiempo real el margen de aviso.

### FR-4 Delivery by Telegram
Cuando llegue `remind_at`, el sistema debe intentar enviar el mensaje por Telegram al chat configurado.

### FR-5 Deduplication
El mismo reminder no debe enviarse dos veces aunque el worker se reinicie o la ejecución se solape.

### FR-6 Retry handling
Si el envío falla por un error temporal, el sistema debe reintentar hasta un máximo configurable.

### FR-7 Edit and cancel
Si el evento cambia o se cancela, los reminders asociados deben actualizarse o cancelarse.

### FR-8 Auditability
El sistema debe permitir inspeccionar, al menos, reminders pendientes, enviados, cancelados y fallidos.

## 4. Non-functional requirements

### NFR-1 Reliability
El sistema debe priorizar entrega fiable sobre sofisticación conversacional.

### NFR-2 Simplicity
La primera versión debe ser pequeña, comprensible y operable por una sola persona en un VPS.

### NFR-3 Recoverability
Tras reinicio del VPS o del proceso, el sistema debe poder retomar reminders pendientes sin corromper el estado.

### NFR-4 Observability
Cada reminder debe dejar rastro suficiente para saber si se creó, se modificó, se envió o falló.

### NFR-5 Maintainability
La lógica crítica de scheduling y delivery debe vivir en código explícito, no en prompts largos o estados ad hoc.

## 5. Architecture

### 5.1 High-level design

Arquitectura hexagonal con tres capas:

1. **Aplicación** (`src/application/`): puertos (interfaces) y casos de uso.
   La lógica de negocio no conoce SQL, Telegram ni OpenClaw.
2. **Infraestructura** (`src/infrastructure/`): implementaciones concretas de los puertos
   — SQLite vía npm driver, delivery Telegram vía OpenClaw CLI, reloj del sistema.
3. **Adaptadores** (`src/adapters/`): entrypoints CLI que invocan casos de uso
   a través del composition root.

Flujo principal:
1. El agente recibe una petición del usuario.
2. El agente crea o actualiza el evento en Google Calendar.
3. El agente invoca el CLI de Agenda Sentinel para crear/actualizar/cancelar reminders.
4. El scheduler (`src/worker/scheduler.js`) ejecuta dispatch cada 60s.
5. El dispatch reclama reminders vencidos, los envía por Telegram vía OpenClaw CLI,
   y persiste el resultado.

### 5.2 Components

#### A. Conversational adapter (el agente)
Responsabilidades:
- interpretar intención del usuario
- pedir aclaraciones si faltan datos
- llamar a Calendar
- invocar el CLI de Agenda Sentinel para crear, editar o cancelar reminders

#### B. Calendar integration
Responsabilidades:
- crear y actualizar eventos
- devolver `calendar_event_id`
- servir de fuente de verdad del evento

#### C. Application layer (hexagonal core)
Responsabilidades:
- puertos: `ReminderRepository`, `ReminderDeliveryPort`, `ClockPort`
- casos de uso: `CreateReminder`, `UpdateReminder`, `CancelReminder`,
  `ListReminders`, `DispatchDueReminders`, `InitReminderStore`
- políticas de dominio: deduplicación, reintentos, transiciones de estado

#### D. Infrastructure adapters
Responsabilidades:
- `SqliteReminderRepository`: persistencia SQLite con driver npm `sqlite3`
- `OpenClawTelegramDelivery`: envío de mensajes vía `openclaw` CLI
- `SystemClock`: reloj del sistema para timestamps

#### E. Scheduler + Watcher
Responsabilidades:
- `scheduler.js`: proceso persistente que invoca dispatch cada 60s
- `ensure-scheduler.js`: watcher daemon sin LLM que reinicia el scheduler si cae

## 6. Data model

### 6.1 Table: reminders
Campos mínimos recomendados:
- `id` TEXT PRIMARY KEY
- `calendar_event_id` TEXT NULL
- `user_chat_id` TEXT NOT NULL
- `channel` TEXT NOT NULL
- `account_id` TEXT NULL
- `title` TEXT NOT NULL
- `message_text` TEXT NOT NULL
- `event_start_at` TEXT NULL
- `remind_at` TEXT NOT NULL
- `status` TEXT NOT NULL
- `retry_count` INTEGER NOT NULL DEFAULT 0
- `max_retries` INTEGER NOT NULL DEFAULT 3
- `last_error` TEXT NULL
- `sent_at` TEXT NULL
- `cancelled_at` TEXT NULL
- `dedupe_key` TEXT NOT NULL UNIQUE
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

### 6.2 Status values
- `pending`
- `sending`
- `sent`
- `failed`
- `cancelled`

### 6.3 Recommended indexes
- index por `status, remind_at`
- index por `calendar_event_id`
- unique index por `dedupe_key`

## 7. Core flows

### 7.1 Create flow
1. El agente interpreta la petición.
2. Si aplica, crea evento en Calendar.
3. Calcula `remind_at`.
4. Construye `message_text` final.
5. Inserta reminder en SQLite con `status = pending`.
6. Responde al usuario confirmando evento y/o recordatorio.

### 7.2 Update flow
1. El usuario cambia hora, fecha o margen.
2. El agente actualiza Calendar.
3. El agente actualiza reminders asociados.
4. Si el reminder ya fue enviado, no se reabre salvo decisión explícita.

### 7.3 Cancel flow
1. El usuario cancela evento o reminder.
2. El agente cancela el evento en Calendar si aplica.
3. Los reminders pendientes asociados pasan a `cancelled`.

### 7.4 Dispatch flow
1. Cada minuto el worker busca reminders con `status = pending` y `remind_at <= now`.
2. Los marca como `sending` en una transacción segura.
3. Intenta el envío por Telegram.
4. Si tiene éxito, marca `sent` y `sent_at`.
5. Si falla, incrementa `retry_count` y guarda `last_error`.
6. Si supera `max_retries`, marca `failed`.

## 8. Delivery rules

- el mensaje final debe quedar persistido antes de la hora de envío
- el worker no debe improvisar contenido
- los datos mínimos del mensaje deben incluir título y hora cuando aporten claridad
- si el aviso sale ligeramente tarde, el texto puede indicarlo, pero esa redacción debe venir resuelta en capa de creación o en una regla de formato explícita

## 9. Error handling

### 9.1 Temporary delivery failure
Ejemplos:
- fallo transitorio del canal
- timeout
- error recuperable del proveedor

Acción:
- mantener o devolver a `pending`
- registrar error
- aplicar retry con límite

### 9.2 Permanent failure
Ejemplos:
- chat inválido
- configuración ausente
- cuenta de envío rota

Acción:
- marcar `failed`
- dejar trazabilidad visible

### 9.3 Data inconsistency
Ejemplos:
- reminder sin `user_chat_id`
- evento cambiado sin sincronización

Acción:
- no intentar envío ciego
- registrar error operativo
- permitir reparación manual

## 10. Operations and observability

### 10.1 Required logs
- creación de reminder
- actualización de reminder
- cancelación de reminder
- intento de envío
- éxito de envío
- fallo y motivo

### 10.2 Minimum operator commands
Se recomienda disponer de scripts o comandos para:
- listar reminders pendientes
- listar fallidos
- reintentar fallidos
- cancelar reminders por `calendar_event_id`
- inspeccionar próximos envíos

### 10.3 Health checks
Mínimos:
- acceso a SQLite
- capacidad de envío Telegram
- acceso a Calendar cuando se crea o actualiza un evento

## 11. Technical and infrastructure prerequisites

Resumen, ampliado en `docs/infrastructure-requirements.md`:
- OpenClaw funcional en el VPS
- Telegram operativo para la cuenta de envío del agente
- integración funcional con Google Calendar
- almacenamiento persistente para SQLite y logs
- scheduler fiable cada minuto
- reloj del sistema sincronizado
- backups básicos
- secretos fuera del repo

## 12. Implementation proposal

### 12.1 Suggested stack
- Node.js para el worker e integración local
- SQLite como persistencia inicial
- scripts CLI o tool wrapper para operaciones de mantenimiento

### 12.2 Current layout

```text
src/
  application/
    ports/
      ReminderRepository.js
      ReminderDeliveryPort.js
      ClockPort.js
    use-cases/
      CreateReminder.js
      UpdateReminder.js
      CancelReminder.js
      ListReminders.js
      DispatchDueReminders.js
      InitReminderStore.js
      shared.js
  infrastructure/
    persistence/sqlite/
      db.js               # npm sqlite3 driver wrapper
      SqliteReminderRepository.js
    delivery/openclaw/
      OpenClawTelegramDelivery.js
    time/
      SystemClock.js
  adapters/cli/
    commands/
      create-reminder.js
      update-reminder.js
      cancel-reminder.js
      list-reminders.js
      init-db.js
      dispatch-reminders.js
    shared/
      cli.js
  interfaces/
    composition-root.js    # DI wiring
  lib/
    cli.js                 # CLI parsing utilities
    time.js                # time utilities (nowIso, toSqlLiteral)
  worker/
    scheduler.js           # persistent scheduler process
scripts/
  start-scheduler.sh       # starts scheduler + watcher
  stop-scheduler.sh        # stops scheduler
  ensure-scheduler.js      # watcher daemon (no LLM)
sql/
  schema.sql
data/
  reminders.db
logs/
  delivery.log
  scheduler.out.log
  scheduler.err.log
  watcher.log
```

### 12.3 Migration path
Fase 1:
- one-shot reminders
- evento + un reminder
- retries básicos
- logs básicos

Fase 2:
- múltiples reminders por evento
- plantillas más ricas
- vista operativa de pendientes y fallidos
- sync más robusto con Calendar

## 13. Risks and mitigations

### Riesgo
Seguir confiando la ejecución a prompts periódicos.

Mitigación
Mover scheduling y delivery a código explícito con persistencia fuerte.

### Riesgo
Solapes de ejecuciones y duplicados.

Mitigación
Transacciones, `dedupe_key` única y estado `sending`.

### Riesgo
Desajuste entre Calendar y reminders internos.

Mitigación
Actualizar ambos en la misma operación lógica y disponer de comando de reconciliación manual.

## 14. Open questions

- si el primer delivery técnico debe hacerse desde OpenClaw directamente o mediante un wrapper interno dedicado
- si los recordatorios sin evento deben crear un evento invisible/técnico o permanecer como reminder puro
- si el sistema debe soportar recordatorios recurrentes en el MVP o dejarlos para fase posterior

## 15. Recommended next steps

1. confirmar nombre final del proyecto
2. crear repo GitHub privado
3. implementar esquema SQLite inicial
4. implementar create/update/cancel
5. implementar worker de dispatch
6. validar con pruebas controladas a +5 min y +15 min
