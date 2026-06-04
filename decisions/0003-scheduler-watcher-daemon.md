# ADR 0003 — Scheduler watcher daemon (no LLM)

Fecha: 2026-06-03
Estado: Accepted

## Contexto

Agenda Sentinel ejecuta un scheduler persistente (`src/worker/scheduler.js`) como proceso Node.js
que hace dispatch cada 60 segundos. Si ese proceso cae, los recordatorios dejan de entregarse
hasta que alguien lo detecta y reinicia.

Inicialmente se usó un cron job de OpenClaw (`agenda-sentinel-ensure-scheduler`) con `agentTurn`
para verificar y reiniciar el scheduler cada 2 minutos, pero esto introducía dos problemas:

1. **Dependencia de LLM**: un healthcheck trivial (comprobar PID + reiniciar) requería un turno
   completo de agente, consumiendo tokens y añadiendo latencia innecesaria.
2. **Timeouts con modelos locales**: modelos como `qwen2.5-coder:3b` tardaban ~390s en responder
   a un prompt de una línea, excediendo el timeout y provocando falsos negativos.

## Decisión

Sustituir la supervisión basada en cron + LLM por un watcher daemon puro en Node.js
(`scripts/ensure-scheduler.js`) que:

- Corre como proceso hijo de `start-scheduler.sh`
- Comprueba cada 120s si el scheduler está vivo (PID file + `kill -0`)
- Reinicia el scheduler automáticamente si no lo encuentra
- No involucra ningún LLM — es lógica de proceso pura
- Escribe un log mínimo en `logs/watcher.log`

## Consecuencias

### Positivas

- Cero dependencia de LLM para supervisión operativa
- Latencia de detección predecible (120s máximo)
- Sin consumo de tokens para healthchecks
- Más fiable: no sujeto a timeouts de modelo, rate limits ni backoffs
- Arranque y parada integrados en `start-scheduler.sh` / `stop-scheduler.sh`

### Costes y trade-offs

- Un proceso más corriendo en el VPS (~20MB RAM)
- El watcher no notifica proactivamente si el scheduler cae (solo lo reinicia)
- La detección de fallos sistémicos (ej. wallet sin saldo) sigue delegada al
  healthcheck diario (`agenda-sentinel-daily-healthcheck`)

## Verificación

- `scripts/start-scheduler.sh` arranca scheduler + watcher
- `scripts/stop-scheduler.sh` para scheduler
- El watcher sobrevive a reinicios del scheduler y lo recupera
- El cron `agenda-sentinel-ensure-scheduler` queda como respaldo con modelo cloud
