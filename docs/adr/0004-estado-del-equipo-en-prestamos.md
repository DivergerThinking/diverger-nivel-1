# 0004. El estado del equipo lo sirve el contexto de préstamos

- **Estado:** Propuesto
- **Fecha:** 14/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

`GET /api/equipos` devuelve cada equipo con su estado, persona y fecha de devolución. El nombre es del contexto `equipos` y el estado sale de las reservas y préstamos, del contexto `prestamos`. No puede haber dependencias en los dos sentidos.

## Opciones

1. **`prestamos` sirve la lista.** `prestamos` depende de `equipos`, lee los equipos de su `index.ts` y les añade el estado.
2. **`equipos` guarda el estado.** `prestamos` escribe el estado en los documentos de `equipos`, lo que cruza contextos en las escrituras.

## Decisión

Opción 1: cada contexto escribe solo en sus colecciones, como pide la constitución, y la dependencia va en un solo sentido.

## Consecuencias

`equipos` solo expone por HTTP el alta; su `index.ts` exporta `listarEquipos` y `obtenerEquipo` para `prestamos`.
