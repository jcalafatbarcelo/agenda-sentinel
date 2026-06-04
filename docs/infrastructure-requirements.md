# Infrastructure requirements

Requisitos mínimos del VPS para que Agenda Sentinel funcione de forma fiable.

## 1. Runtime y sistema

### Obligatorio
- Linux estable en VPS
- Reloj del sistema correcto y sincronizado por NTP
- Node.js 20+ (22 recomendado)
- Acceso de escritura persistente a disco para SQLite y logs

### Recomendado
- Supervisor de procesos o systemd (el watcher incluido cubre el caso básico)
- Rotación de logs
- Backup periódico de `data/reminders.db`

## 2. OpenClaw

### Obligatorio
- OpenClaw operativo en el VPS
- Canal Telegram configurado y funcional
- `openclaw` CLI instalado y autenticado (para delivery real)

### Verificaciones mínimas
- Envío de mensaje Telegram exitoso desde el entorno
- Ejecución periódica estable sin depender de sesiones manuales
- Logs accesibles para auditoría

## 3. Integración con Google Calendar

### Obligatorio
- Credenciales válidas para la cuenta que gestiona calendario
- CLI o integración funcional para crear y actualizar eventos
- Acceso estable a la red para consultar y modificar Calendar

### Recomendado
- Cuenta dedicada para automatización, separada de la identidad principal

## 4. Persistencia

### Base de datos
- SQLite local en volumen persistente
- Driver npm `sqlite3` (incluido en `package.json`)
- No requiere el binario `sqlite3` del sistema

### Archivos
- `data/reminders.db`
- `logs/delivery.log`
- `logs/scheduler.out.log`
- `logs/scheduler.err.log`
- `logs/watcher.log`

## 5. Scheduler / worker

### Obligatorio
- Ejecución cada minuto
- Protección frente a doble ejecución simultánea
- Reintentos ante errores temporales de entrega
- Registro de errores y resultado de envío

### Mecanismos disponibles
- **Supervisión mutua**: scheduler y watcher se vigilan entre sí (sin crons, sin LLM)
- **Healthcheck diario** (OpenClaw): auditoría cada mañana a las 09:15 CET

### Recomendación
Usar `scripts/start-scheduler.sh` que arranca scheduler + watcher en un solo comando.

## 6. Telegram delivery

### Obligatorio
- Ruta técnica de envío fiable (`openclaw` CLI)
- Chat destino conocido y persistente
- Manejo de errores de entrega

### Recomendado
- Guardar `channel`, `account_id` y `user_chat_id` en cada reminder
- Persistir `sent_at`, `retry_count` y `last_error`

## 7. Observabilidad

### Obligatorio
- Logs de creación, actualización, cancelación y envío
- Capacidad de saber por qué un reminder no salió
- Capacidad de saber si salió duplicado o no salió

### Recomendado
- Comandos CLI de diagnóstico ya incluidos
- Listado de reminders pendientes, enviados y fallidos

## 8. Seguridad

### Obligatorio
- Secretos fuera del repo
- Permisos mínimos sobre credenciales y ficheros de datos
- No exponer la base ni logs a interfaces públicas

### Recomendado
- Separar configuración de desarrollo y producción
- Revisar backups para no filtrar datos personales

## 9. Operación y mantenimiento

### Obligatorio
- Procedimiento de recovery tras reinicio del VPS
- Procedimiento para reintentar reminders fallidos
- Procedimiento para editar o cancelar reminders asociados a eventos movidos

### Recomendado
- Tests automatizados (`npm test`)
- Pruebas manuales controladas para eventos a +5 min y +15 min
- Checklist de despliegue y checklist de validación post-despliegue
