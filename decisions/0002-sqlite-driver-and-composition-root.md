# ADR 0002 — SQLite driver npm + composition root

Fecha: 2026-06-01
Estado: Accepted

## Contexto

Agenda Sentinel usaba el binario del sistema `sqlite3` para persistencia SQLite desde Node.
Esto añadía acoplamiento operativo al host y una superficie de fallo extra.

Además, la construcción de dependencias de la aplicación estaba parcialmente acoplada en la capa de aplicación.

## Decisión

1. Sustituir el acceso SQLite por shell (`sqlite3` CLI) por un adapter de infraestructura basado en el paquete npm `sqlite3`.
2. Introducir composition root explícito en `src/interfaces/composition-root.js` para cablear:
- `reminderRepository`
- `reminderDelivery`
- `clock`
3. Mantener puertos de aplicación para preservar la frontera hexagonal.

## Consecuencias

### Positivas

- Menor dependencia de binarios del sistema.
- Menor fragilidad en despliegues VPS/container.
- Mejor trazabilidad de dependencias en `package.json` / lockfile.
- Frontera de inyección más clara y alineada con arquitectura hexagonal.

### Costes y trade-offs

- Se añade dependencia nativa npm (`sqlite3`) y su mantenimiento.
- Ajuste de tests para evitar invocaciones al binario del sistema.

## Verificación

- `npm test` en `projects/agenda-sentinel`
- Resultado validado: 8/8 tests OK tras la migración.

