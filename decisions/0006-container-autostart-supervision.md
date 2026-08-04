# ADR 0006 - Container autostart for Agenda Sentinel

Fecha: 2026-06-05
Estado: Accepted

## Contexto

Agenda Sentinel tenia supervision mutua entre scheduler y watcher, pero esa proteccion
solo cubria el caso en el que uno de los dos procesos siguiera vivo. Si el contenedor
OpenClaw se reiniciaba, ambos procesos morian a la vez y Agenda Sentinel no volvia a
arrancar hasta intervencion manual.

El incidente del 2026-06-04/2026-06-05 mostro este hueco: el watcher dejo de registrar
vida el 2026-06-04 a las 17:02 Europe/Madrid, OpenClaw arranco de nuevo a las 20:20,
y Agenda Sentinel no se recupero hasta el arranque manual del 2026-06-05 a las 12:07.

## Decision

Anadir un mecanismo generico de autostart en el workspace:

- `scripts/autostart-services.sh` ejecuta scripts ejecutables en `services/autostart/*.sh`.
- `services/autostart/agenda-sentinel.sh` arranca Agenda Sentinel si su scheduler no esta vivo.
- `/entrypoint.sh` del contenedor llama al autostart como usuario `node` antes de arrancar
  el servidor OpenClaw.

El healthcheck diario de OpenClaw se mantiene como defensa externa:

- modelo principal: `deepseek/deepseek-v4-flash`
- fallbacks: `openai/gpt-5.5`, `google/gemini-2.5-flash`
- alerta Telegram tras 1 fallo

## Consecuencias

### Positivas

- Agenda Sentinel se recupera tras reinicios normales del contenedor.
- El mecanismo permite registrar servicios futuros sin volver a modificar el entrypoint.
- El healthcheck externo sigue avisando si la recuperacion automatica falla.

### Limitaciones

- Si el contenedor se recrea desde una imagen limpia y no conserva el cambio de
  `/entrypoint.sh`, habra que portar este hook al build/compose definitivo.
- El autostart no sustituye un supervisor host-level como systemd o Docker healthchecks;
  cubre el arranque operativo dentro del contenedor actual.

## Verificacion

- `scripts/autostart-services.sh` ejecutado manualmente.
- Agenda Sentinel detectado como ya activo: scheduler pid `4654`.
- Healthcheck manual con DeepSeek Flash: `AGENDA_SENTINEL_HEALTHCHECK_OK`.
