# ADR: Estrategia de integración con Google Calendar

- **Fecha:** 2026-06-04 12:12:59
- **Estado:** Aceptado
- **Autores:** Kudo, Jaime Calafat

---

## Contexto

Agenda Sentinel necesita saber cuándo los eventos de Google Calendar cambian (movidos, cancelados, modificados) para mantener sincronizados los reminders asociados.

Actualmente, la integración con Calendar está completamente delegada en el agente OpenClaw: el agente interpreta la intención del usuario, crea/modifica el evento en Calendar y luego persiste el reminder en Sentinel mediante CLI. Sentinel no sabe nada de Calendar.

Esto presenta dos opciones:

- **Opción A:** Llevar Calendar al core de Sentinel — que Sentinel hable directamente con la API de Calendar, escuche cambios y actualice reminders automáticamente.
- **Opción B:** Mantener Calendar delegado en el agente, como ahora, y en el futuro añadir un sistema de conectores opcionales en Sentinel para escuchar cambios vía polling o webhook.

Nos encontramos en fase temprana del proyecto (v0.1.0) y queremos minimizar complejidad operativa sin cerrar la puerta a una arquitectura más robusta más adelante.

---

## Decisión

Se elige la **Opción B**: Google Calendar permanece delegado en el agente OpenClaw como fuente de verdad del evento, no como parte del core de Sentinel.

A futuro, se diseñará un sistema de conectores extensible en Sentinel que permita:
- polling periódico a Google Calendar API para detectar cambios en eventos activos
- webhooks entrantes desde Google Calendar (push notifications)
- conectores equivalentes para Office 365 y Apple iCal bajo la misma interfaz

Criterios que pesaron en la decisión:
- **Simplicidad:** mantener el core de Sentinel pequeño y centrado en su responsabilidad (persistencia + dispatch determinista)
- **Separación de concerns:** Calendar es fuente de verdad del *evento*; Sentinel es motor del *recordatorio*. No deben acoplarse en esta fase.
- **Extensibilidad:** diseñar el conector futuro como interfaz de plugin permite añadir fuentes sin reescribir el core.

---

## Consecuencias

### Positivas

- Sentinel se mantiene simple, testeable y de especialidad única.
- El agente conserva control total sobre cuándo y cómo interactúa con Calendar.
- Si cambia la fuente de verdad (Calendar → otra), solo cambia la integración del agente, no Sentinel.
- La arquitectura futura de conectores permitirá añadir Google Calendar, Office 365 y Apple iCal sin modificar el core.

### Negativas

- Riesgo de desincronización: si el agente no actualiza un reminder cuando cambia un evento en Calendar, Sentinel queda con datos obsoletos.
- Más responsabilidad en la capa de integración del agente, que es código de prompt o script, no código determinista.
- La sincronización correcta depende de que cada implementación del agente siga el contrato correctamente.

### Impacto en el proyecto

- No hay cambios en el core ni en la base de datos por ahora.
- En futuras iteraciones se añadirá el directorio `src/connectors/` con la interfaz `CalendarConnector` y las implementaciones específicas.
- El roadmap del proyecto debe reflejar esta decisión: primero estabilizar v0.x sin Calendar en core, luego añadir conectores.

---

## Alternativas consideradas

### Alternativa A — Calendar como adaptador en el core de Sentinel

Sentinel hablaría directamente con la API de Google Calendar, manteniendo una copia local de eventos y detectando cambios vía polling o webhooks.

**Pros:**
- Sincronización automática sin depender del agente.
- Un solo punto de verdad técnico para la trazabilidad evento → reminder.

**Contras:**
- Complejidad operativa alta: OAuth, refresh tokens, webhooks, reconciliación de estados.
- Calendar no es un sistema de reminders puro; modelar "evento con recordatorio" requiere propiedades extendidas o convenciones.
- Si Calendar falla, no debería bloquear la entrega de reminders ya creados — pero meterlo en el core hace más difícil mantener ese aislamiento.

---

## Revisión futura

Esta decisión se revisará cuando:
- Se estabilice la v1.0 de Agenda Sentinel.
- Se identifique una necesidad recurrente de desincronización entre Calendar y los reminders que justifique la automatización.
- Se quiera añadir soporte para múltiples fuentes de calendario (Office 365, iCal) con una interfaz unificada.
