# 0004. El estado de los equipos lo da el contexto de préstamos

- **Estado:** Propuesto
- **Fecha:** 11/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

`GET /api/equipos` devuelve cada equipo con su nombre (dato de `equipos`) y su estado, persona y fecha de devolución (datos de `prestamos`). `prestamos` ya depende de `equipos` para saber si un equipo existe; si `equipos` leyera los préstamos, las dependencias formarían un ciclo.

## Opciones

1. **La lista de equipos con su estado está en `prestamos`**, que lee los equipos del `index.ts` de `equipos` y les añade el estado de sus ocupaciones.
2. **`equipos` guarda una copia del estado**, que `prestamos` actualiza con eventos. Añade eventos y una copia que se puede desfasar.

## Decisión

La opción 1: no hay ciclo, cada contexto escribe solo sus colecciones y el estado sale siempre de un único sitio.

## Consecuencias

- La operación `GET /api/equipos` está en el contrato de `prestamos` aunque su ruta empiece por `/api/equipos`, porque la ruta la fija el cliente.
- `equipos` exporta `listarEquipos` y `obtenerEquipo` en su `index.ts`.
