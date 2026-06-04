# ADR 0004 — Cron supervision: de agentTurn a process watcher nativo

Fecha: 2026-06-03
Estado: Accepted

## Contexto

El cron `agenda-sentinel-ensure-scheduler` se creó originalmente como `agentTurn` de OpenClaw
para verificar el estado del scheduler cada 2 minutos. Su prompt instruía al agente a ejecutar
un comando de shell de una línea y devolver el resultado.

Este enfoque resultó frágil en producción por varias razones:

1. **Modelos locales (qwen2.5-coder:3b) causaban timeouts** de ~390s para un prompt trivial,
   haciendo que el healthcheck fallara sistemáticamente.
2. **Modelos cloud consumían tokens innecesariamente** para una tarea que no requiere
   interpretación de lenguaje natural.
3. **La latencia del healthcheck era impredecible**, dependiendo de la carga del proveedor
   y del modelo.
4. **Un fallo en el healthcheck** (timeout, rate limit, backoff) no significaba que el
   scheduler estuviera caído, generando falsas alarmas.

## Decisión

1. **Crear un watcher daemon nativo en Node.js** (`scripts/ensure-scheduler.js`, ADR-0003)
   que supervisa el scheduler sin LLM.

2. **Implementar supervisión mutua**: el scheduler también vigila al watcher y lo
   reinicia si muere. Ambos procesos se protegen entre sí sin dependencias externas.

3. **El watcher notifica vía Telegram cuando detecta y recupera un crash** del scheduler,
   usando `openclaw message send` directamente (sin LLM) con cooldown de 30 min.

4. **El cron `agenda-sentinel-ensure-scheduler` queda desactivado** (2026-06-03).
   La supervisión mutua scheduler↔watcher lo reemplaza completamente.

5. **`start-scheduler.sh` solo arranca el scheduler**. El scheduler arranca el watcher
   en su primer tick de supervisión, evitando duplicados.

## Principio general

Las tareas operativas deterministas (comprobar un PID, reiniciar un proceso) no deben
depender de un LLM. Se ejecutan como código nativo.

Los LLM se reservan para tareas que requieren interpretación, decisión contextual o
comunicación con el usuario.

## Consecuencias

### Positivas

- Separación clara entre supervisión operativa (código) y auditoría (LLM)
- Supervisión mutua: si uno muere, el otro lo revive en ≤120s
- Cero dependencia de crons externos para supervisión básica
- Notificación directa por Telegram solo cuando hay incidencia real (sin LLM)
- Totalmente portable: funciona en cualquier OpenClaw sin configuración adicional
- Cero consumo de tokens para healthchecks rutinarios

### Costes y trade-offs

- Si ambos procesos mueren simultáneamente (OOM killer, corte de luz), no hay
  autorecuperación hasta intervención manual o healthcheck diario
- La notificación de crash usa `openclaw` CLI (requiere que OpenClaw esté operativo)
- Dos procesos Node en vez de uno (~40MB RAM total)

## Verificación

- `start-scheduler.sh` arranca solo el scheduler; el scheduler arranca el watcher
- Matar el watcher → el scheduler lo revive en ≤120s (probado: ~80s)
- Matar el scheduler → el watcher lo revive y notifica por Telegram
- Cron `agenda-sentinel-ensure-scheduler` desactivado
- Healthcheck diario notifica estado cada mañana a las 09:15 CET
