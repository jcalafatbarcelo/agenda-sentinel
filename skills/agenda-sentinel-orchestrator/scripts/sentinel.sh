#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd -- "$SKILL_DIR/../.." && pwd)"

cd "$REPO_ROOT"

ACTION="${1:-}"
shift || true

case "$ACTION" in
  init-db)
    exec npm run db:init -- "$@"
    ;;
  create)
    exec npm run reminder:create -- "$@"
    ;;
  update)
    exec npm run reminder:update -- "$@"
    ;;
  cancel)
    exec npm run reminder:cancel -- "$@"
    ;;
  list)
    exec npm run reminder:list -- "$@"
    ;;
  dispatch)
    exec npm run worker:dispatch -- "$@"
    ;;
  scheduler)
    exec npm run worker:scheduler -- "$@"
    ;;
  *)
    echo "Usage: $0 {init-db|create|update|cancel|list|dispatch|scheduler} [args...]" >&2
    exit 1
    ;;
esac
