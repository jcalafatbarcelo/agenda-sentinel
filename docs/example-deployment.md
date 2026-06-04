# Example deployment

Este documento muestra un ejemplo real de cómo desplegar Agenda Sentinel junto a un
agente OpenClaw. Adáptalo a tu agente y rutas.

## Arquitectura de despliegue

```
workspace/projects/agenda-sentinel/   ← código, datos, logs
  ├── scripts/start-scheduler.sh      ← arranque (scheduler + watcher mutuo)
  ├── scripts/stop-scheduler.sh       ← parada
  ├── data/reminders.db               ← producción
  └── logs/                           ← producción

workspace-tu-agente/skills/agenda-sentinel-orchestrator/  ← skill del agente
  └── scripts/sentinel.sh              ← wrapper CLI
```

Una sola instancia del proyecto puede funcionar como desarrollo y producción.

## Skill del agente

La skill se instala desde `skills/agenda-sentinel-orchestrator/` del repo en el workspace
de tu agente. Contiene:

- `SKILL.md` — instrucciones para el agente
- `references/` — contrato CLI y modelo de interacción
- `scripts/sentinel.sh` — wrapper que invoca los comandos de Agenda Sentinel

## Supervisión

- **Supervisión mutua**: scheduler y watcher se vigilan entre sí (sin crons, sin systemd)
- **Healthcheck diario**: cron de OpenClaw, recomendado a primera hora
- **Notificaciones de crash**: configura `AGENDA_SENTINEL_NOTIFY_CHAT` para que el watcher
  te avise por Telegram si el scheduler cae

## Variables de entorno recomendadas

`start-scheduler.sh` rellena todas las variables con defaults. Solo necesitas
configurar la notificación:

```bash
export AGENDA_SENTINEL_NOTIFY_CHAT="telegram:TU_CHAT_ID"
```
