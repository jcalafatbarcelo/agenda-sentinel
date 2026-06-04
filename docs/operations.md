# Operations

## Scheduler

Agenda Sentinel usa un scheduler persistente en Node.js que ejecuta dispatch cada minuto.

### Arranque

```bash
./scripts/start-scheduler.sh
```

Esto arranca:
- **Scheduler** (`src/worker/scheduler.js`): proceso principal de dispatch cada 60s
- **Watcher** (`scripts/ensure-scheduler.js`): daemon que monitoriza y reinicia el scheduler si cae

### Parada

```bash
./scripts/stop-scheduler.sh
```

El watcher se detiene junto con el scheduler.

### Arranque solo del scheduler (el watcher arranca automáticamente por supervisión mutua)

```bash
npm run worker:scheduler
```

## Watcher daemon

El watcher (`scripts/ensure-scheduler.js`) es un proceso Node nativo sin dependencia de LLM:

- Comprueba cada 120s si el scheduler está vivo (PID file + `kill -0`)
- Reinicia el scheduler automáticamente si no responde
- Envía notificación por Telegram solo cuando detecta un crash (con cooldown de 30 min
  para evitar spam)
- Si el scheduler muere repetidamente (≥3 veces), escala la notificación
- Escribe logs en `logs/watcher.log`

### Variables de notificación

| Variable | Default | Descripción |
|----------|---------|-------------|
| `AGENDA_SENTINEL_NOTIFY_CHAT` | (ninguno) | Chat Telegram para notificaciones. Sin configurar = notificaciones desactivadas. Ej: `telegram:123456789` |
| `AGENDA_SENTINEL_NOTIFY_ACCOUNT` | (ninguno) | Account ID para `openclaw` CLI |

No debería necesitar intervención manual. Si el scheduler cae, el watcher lo recupera
en un máximo de 120 segundos y te avisa por Telegram.

## Supervisión mutua

El scheduler y el watcher se vigilan mutuamente:

- **Watcher → Scheduler**: cada 120s comprueba que el scheduler está vivo. Si no,
  lo reinicia y notifica por Telegram (con cooldown de 30 min).
- **Scheduler → Watcher**: cada 120s comprueba que el watcher está vivo. Si no,
  lo reinicia.

Esto elimina la necesidad de crons externos o systemd para supervisión básica.
Solo si ambos mueren a la vez (OOM killer, corte de luz) se necesita intervención
manual, y eso lo detecta el healthcheck diario.

### Arranque

`start-scheduler.sh` solo arranca el scheduler. El scheduler arranca el watcher
en su primer tick de supervisión. No es necesario lanzar el watcher manualmente.

## Supervisión externa

### Healthcheck diario

El cron `agenda-sentinel-daily-healthcheck` (09:15 CET) es la única supervisión
externa. Verifica el estado general y notifica solo si detecta anomalías.

El cron `agenda-sentinel-ensure-scheduler` está **desactivado** desde 2026-06-03.
La supervisión mutua scheduler↔watcher lo reemplaza completamente.

## Variables de entorno

| Variable | Default | Descripción |
|----------|---------|-------------|
| `AGENDA_SENTINEL_DELIVERY_MODE` | `log` | `log` o `openclaw-cli` |
| `AGENDA_SENTINEL_POLL_MS` | `60000` | Intervalo del scheduler (ms) |
| `AGENDA_SENTINEL_BATCH_SIZE` | `20` | Máx. recordatorios por tick |
| `AGENDA_SENTINEL_DB_PATH` | `data/reminders.db` | Ruta a SQLite |
| `AGENDA_SENTINEL_DELIVERY_LOG` | `logs/delivery.log` | Ruta al log de delivery |
| `AGENDA_SENTINEL_SQLITE_BUSY_TIMEOUT_MS` | `5000` | Timeout de busy SQLite |
| `AGENDA_SENTINEL_STALE_SENDING_SECONDS` | `300` | Segundos para requeue de stuck |

## Persistencia

Agenda Sentinel usa SQLite mediante el driver npm `sqlite3`. No requiere el binario
`sqlite3` del sistema.

Archivos:
- `data/reminders.db` — base de datos de recordatorios
- `logs/delivery.log` — trazabilidad de entregas
- `logs/scheduler.out.log` — stdout del scheduler
- `logs/scheduler.err.log` — stderr del scheduler
- `logs/watcher.log` — actividad del watcher

## Despliegue actual

En esta instancia, el scheduler y el watcher se supervisan mutuamente.
El healthcheck diario por cron es la única supervisión externa.

## Systemd (alternativa)

```ini
[Unit]
Description=Agenda Sentinel Scheduler
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/agenda-sentinel
Environment=AGENDA_SENTINEL_DELIVERY_MODE=openclaw-cli
ExecStart=/usr/bin/npm run worker:scheduler
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Si se usa systemd, el watcher no es necesario (systemd ya provee reinicio automático).

## Troubleshooting

### El scheduler no arranca

```bash
# Verificar si ya está corriendo
cat logs/scheduler.pid && kill -0 $(cat logs/scheduler.pid)

# Ver logs recientes
tail -50 logs/scheduler.out.log
tail -20 logs/scheduler.err.log
```

### Recordatorios no se entregan

```bash
# Verificar delivery mode
echo $AGENDA_SENTINEL_DELIVERY_MODE

# Ver últimos deliveries
tail -20 logs/delivery.log

# Listar pendientes
npm run reminder:list -- --status pending
```

### Watcher no recupera el scheduler

```bash
# Verificar logs del watcher
tail -20 logs/watcher.log
```
