# Agenda Sentinel Installation Guide

Guía de instalación en Linux/macOS con Node.js.

## 1. Prerrequisitos

- Node.js 20+ (22 recomendado)
- npm
- Git
- Almacenamiento con escritura para SQLite y logs

Opcional (solo para delivery real por Telegram):
- `openclaw` CLI instalado y autenticado

## 2. Clonar e instalar

```bash
git clone https://github.com/jcalafatbarcelo/agenda-sentinel.git
cd agenda-sentinel
npm install
```

## 3. Configuración de runtime

`start-scheduler.sh` rellena todas las variables con defaults razonables.
La única que necesitas configurar explícitamente es `NOTIFY_CHAT` (para recibir
avisos si el scheduler se cae):

```bash
export AGENDA_SENTINEL_NOTIFY_CHAT="telegram:TU_CHAT_ID"
```

El resto solo cámbialas si necesitas ajustar los defaults:

```bash
export AGENDA_SENTINEL_DB_PATH="$PWD/data/reminders.db"
export AGENDA_SENTINEL_DELIVERY_LOG="$PWD/logs/delivery.log"
export AGENDA_SENTINEL_DELIVERY_MODE="log"   # log | openclaw-cli
export AGENDA_SENTINEL_POLL_MS="60000"
export AGENDA_SENTINEL_BATCH_SIZE="20"
export AGENDA_SENTINEL_SQLITE_BUSY_TIMEOUT_MS="5000"
export AGENDA_SENTINEL_STALE_SENDING_SECONDS="300"
```

- `log`: escribe intentos de delivery en log, sin envío real (seguro para validación)
- `openclaw-cli`: envía mensajes reales vía `openclaw` CLI

## 4. Inicializar base de datos

```bash
npm run db:init
```

## 5. Crear recordatorio de prueba

```bash
npm run reminder:create -- \
  --title "Install test" \
  --message-text "Agenda Sentinel is running" \
  --remind-at "2030-01-01T10:00:00Z" \
  --user-chat-id "telegram:123456789" \
  --account-id "my-agent"
```

## 6. Arrancar workers

### Dispatch puntual

```bash
npm run worker:dispatch
```

### Scheduler persistente + watcher (recomendado para producción)

```bash
./scripts/start-scheduler.sh
```

Esto arranca dos procesos:
- **Scheduler**: ejecuta dispatch cada 60s (`src/worker/scheduler.js`)
- **Watcher**: daemon que reinicia el scheduler si se cae (`scripts/ensure-scheduler.js`)

Para parar:

```bash
./scripts/stop-scheduler.sh
```

## 7. Validar instalación

```bash
npm run reminder:list -- --limit 20
npm test
tail -n 50 logs/delivery.log
```

## 8. Notas de producción

- El scheduler debe correr bajo supervisión (`systemd`, `supervisord` o el watcher incluido)
- La base de datos y logs deben estar en almacenamiento persistente
- Hacer backup periódico de `data/reminders.db`
- No commitear secretos ni archivos `.env`
- El watcher no depende de LLM — es un proceso Node nativo sin llamadas externas
