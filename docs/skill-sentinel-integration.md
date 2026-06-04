# Skill + Sentinel integration

Este documento describe cómo se reparten las responsabilidades entre la SKILL del agente y Agenda Sentinel.

## Principio base

- La **SKILL** resuelve la intención del usuario.
- **Agenda Sentinel** garantiza persistencia, scheduling y delivery.

No cumplen el mismo papel.

## Reparto de responsabilidades

### SKILL `agenda-sentinel-orchestrator`
Responsable de:
- interpretar la petición del usuario
- pedir datos mínimos si faltan
- decidir si hay evento en Calendar o reminder directo
- calcular el `remind_at`
- construir el texto final del recordatorio
- llamar a Calendar
- llamar a Agenda Sentinel
- confirmar el resultado al usuario con una respuesta natural y breve

### Agenda Sentinel
Responsable de:
- persistir el reminder en SQLite
- mantener estados `pending`, `sending`, `sent`, `failed`, `cancelled`
- evitar duplicados
- ejecutar el dispatch por scheduler
- enviar el mensaje por Telegram
- registrar trazabilidad operativa

## Flujo operativo recomendado

### Crear recordatorio con evento
1. El agente detecta evento + reminder.
2. El agente crea el evento en Calendar.
3. El agente obtiene `calendar_event_id`.
4. El agente llama a la wrapper de Agenda Sentinel para crear el reminder.
5. Agenda Sentinel lo guarda en SQLite.
6. El scheduler lo envía por Telegram cuando toca.

### Crear recordatorio directo
1. El agente detecta que no hace falta evento formal.
2. El agente construye `title`, `message_text` y `remind_at`.
3. El agente crea el reminder en Agenda Sentinel.
4. El scheduler lo envía cuando toca.

### Editar
1. El agente actualiza Calendar si existe evento.
2. El agente actualiza el reminder asociado en Agenda Sentinel.
3. El próximo disparo usa ya el nuevo tiempo persistido.

### Cancelar
1. El agente cancela el evento si aplica.
2. El agente cancela el reminder pendiente en Agenda Sentinel.
3. El scheduler deja de considerarlo.

## Por qué esta separación es importante

Si la SKILL intentara resolver también la entrega futura:
- volveríamos a depender de cron + prompt
- aumentaría el riesgo de duplicados
- sería difícil auditar por qué algo se envió o no

Si Agenda Sentinel intentara interpretar intención conversacional:
- meteríamos demasiada inteligencia variable en la capa crítica
- se volvería más frágil editar o mantener reglas de negocio

La separación correcta es:
- **intención y orquestación arriba**
- **ejecución determinista abajo**

## Contrato técnico mínimo

La SKILL debe entregar a Agenda Sentinel, como mínimo:
- `title`
- `message_text`
- `remind_at`
- `user_chat_id`
- `account_id`
- `calendar_event_id` cuando exista
- `event_start_at` cuando aplique

## UX de confirmación

Por defecto, la SKILL debe responder como secretaria útil, no como volcado técnico.

### Comportamiento esperado
- una sola confirmación por acción completada
- lenguaje natural y breve
- incluir la hora efectiva cuando ayude
- ocultar ids y estados internos salvo petición expresa

### Ejemplos buenos
- `Hecho, ya te avisaré a las 00:34.`
- `Perfecto, te lo dejo apuntado y te aviso media hora antes.`
- `Listo, ya he actualizado el recordatorio.`
- `Hecho, ya no te lo recordaré.`

### Ejemplos a evitar por defecto
- listados de campos internos
- `status: pending`
- `user_chat_id: telegram:...`
- repetir dos veces la misma confirmación

## Wrapper recomendado

Ruta:
- `skills/agenda-sentinel-orchestrator/scripts/sentinel.sh`

Ventajas:
- la SKILL no necesita recordar los npm scripts internos
- el contrato de entrada queda más estable
- si cambia la implementación interna, la wrapper puede absorber el cambio

## Exportabilidad

La SKILL vive dentro del repo de Agenda Sentinel para que ambos viajen juntos si más adelante quieres:
- empaquetar la SKILL
- mover el repo a otro entorno
- versionar conjuntamente comportamiento conversacional y backend técnico
