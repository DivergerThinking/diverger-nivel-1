# 0003. El listado de equipos lo sirve el contexto de préstamos

- **Estado:** Propuesto
- **Fecha:** 06/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

`GET /api/equipos` devuelve cada equipo con su estado y, si está reservado o prestado, su persona y su fecha de devolución. El nombre del equipo es del contexto `equipos`, pero el estado, la persona y la fecha son del préstamo activo, que escribe `prestamos`. `prestamos` ya depende de `equipos` para saber si un equipo existe, así que si `equipos` consultara a `prestamos` habría un ciclo.

## Opciones

1. **Lo sirve `prestamos`.** Lee los equipos a través del `index.ts` de `equipos` y les añade el estado de su préstamo activo.
2. **Lo sirve `equipos`.** Necesitaría el estado de `prestamos`, lo que crea un ciclo, o una copia del estado en `equipos` mantenida con eventos.

## Decisión

Opción 1: no hay ciclo ni copia de datos, y la regla de la constitución de que cada contexto escribe solo en sus colecciones se cumple.

## Consecuencias

- La ruta `GET /api/equipos` está en el contrato de `prestamos`, aunque su prefijo sea el de equipos (ADR 0001).
- `equipos` ofrece en su `index.ts` la lista y la búsqueda por id de los equipos, para `prestamos`.
