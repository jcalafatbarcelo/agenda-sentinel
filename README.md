# Agenda Sentinel

[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](package.json)
[![Tests](https://img.shields.io/badge/tests-8%2F8-green)](test/)

Motor fiable de recordatorios y scheduling para agentes OpenClaw. Usa Google Calendar
como fuente de verdad del evento y entrega determinista vía Telegram.

## ¿Por qué?

Los recordatorios por Telegram suelen implementarse con lógica frágil dentro de prompts:
dependen de que el agente "se acuerde" de mirar el reloj en cada turno. Si el agente está
ocupado, hay backoff, o el prompt se desvía, el recordatorio se pierde.

Agenda Sentinel separa la capa conversacional (tu agente) del motor de entrega (código
determinista):

- **Tu agente** interpreta la petición del usuario y persiste el recordatorio
- **Agenda Sentinel** lo dispara a la hora exacta, sin depender de prompts ni LLMs

## Arquitectura

```
┌──────────┐     ┌──────────────────┐     ┌───────────┐
│  Agente  │────▶│ Agenda Sentinel   │────▶│ Telegram  │
│ OpenClaw │     │ (motor interno)   │     │ (entrega) │
└──────────┘     └──────────────────┘     └───────────┘
       │                    │
       ▼                    ▼
┌──────────┐     ┌──────────────────┐
│  Google  │     │    SQLite DB     │
│ Calendar │     │  (reminders)     │
└──────────┘     └──────────────────┘
```

### Componentes

- **Scheduler**: proceso persistente que ejecuta dispatch cada 60s. También vigila al
  watcher y lo reinicia si muere (supervisión mutua). Sin LLM.
- **Watcher**: daemon que reinicia el scheduler si cae y notifica por Telegram.
  Sin LLM.
- **Hexagonal core** (`src/application/`): puertos y casos de uso. La lógica de negocio
  no conoce SQL, Telegram ni OpenClaw.
- **Adaptadores** (`src/adapters/cli/`, `src/infrastructure/`): CLI, SQLite (npm driver),
  delivery Telegram vía OpenClaw CLI.

## Requisitos

- Node.js ≥ 20
- npm
- OpenClaw CLI instalado y autenticado (para delivery real)
- Google Calendar API (opcional, solo para recordatorios vinculados a eventos)

## Inicio rápido

```bash
git clone https://github.com/jcalafatbarcelo/agenda-sentinel.git
cd agenda-sentinel
npm install
npm run db:init
./scripts/start-scheduler.sh    # arranca scheduler + watcher
```

## Comandos

| Comando | Descripción |
|---------|-------------|
| `npm run db:init` | Inicializar base de datos SQLite |
| `npm run reminder:create -- --title ...` | Crear recordatorio |
| `npm run reminder:update -- --id ...` | Actualizar recordatorio |
| `npm run reminder:cancel -- --id ...` | Cancelar recordatorio |
| `npm run reminder:list -- --status pending` | Listar recordatorios |
| `npm run worker:dispatch` | Ejecutar un tick de dispatch |
| `npm run worker:scheduler` | Iniciar scheduler (arranca el watcher automáticamente) |
| `npm run worker:watcher` | Iniciar watcher standalone |
| `npm test` | Ejecutar tests |

## Scripts operativos

| Script | Descripción |
|--------|-------------|
| `scripts/start-scheduler.sh` | Inicia scheduler (el watcher arranca automáticamente) |
| `scripts/stop-scheduler.sh` | Para ambos procesos |
| `scripts/ensure-scheduler.js` | Watcher daemon |

## Documentación

- `INSTALL.md` — guía de instalación completa
- `ENV-SPEC.md` — variables de entorno
- `docs/operations.md` — operación, supervisión y despliegue
- `docs/sdd.md` — diseño técnico (SDD)
- `docs/faq.md` — preguntas frecuentes
- `docs/example-deployment.md` — ejemplo de despliegue con tu agente
- `docs/example-skill/` — plantilla de skill para integrar con tu agente
- `decisions/` — ADRs (Architecture Decision Records)

## Licencia

MIT — usa, modifica y redistribuye libremente.
