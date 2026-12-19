# 0004. El listado de equipos con su estado lo sirve el contexto de préstamos

- **Estado:** Propuesto
- **Fecha:** 19/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

`GET /api/equipos` devuelve cada equipo con su estado y, si está reservado o prestado, la persona y la fecha de devolución. El nombre es del contexto `equipos`; el estado, la persona y la fecha son de `prestamos`. `prestamos` depende de `equipos`, y la dependencia contraria crearía un ciclo.

## Opciones

1. **Lo sirve `prestamos`.** Lee los equipos con `listarEquipos` del `index.ts` de `equipos` y les añade el préstamo activo.
2. **Lo sirve `equipos`, que pregunta a `prestamos`.** Necesita que `equipos` dependa de `prestamos`: ciclo.
3. **Guardar el estado en el equipo.** `prestamos` escribiría en las colecciones de `equipos`, que la constitución prohíbe.

## Decisión

Opción 1. Es la única que respeta que cada contexto escribe solo en sus colecciones y que no hay ciclos.

## Consecuencias

- `equipos` exporta `listarEquipos` y `obtenerEquipo` en su `index.ts`.
- La ruta sigue siendo `GET /api/equipos`, la fijada por el cliente (ADR 0001), aunque esté en el contrato de `prestamos`.
