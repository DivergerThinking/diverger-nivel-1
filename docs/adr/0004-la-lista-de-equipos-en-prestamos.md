# 0004. La lista de equipos con su estado la sirve el contexto de préstamos

- **Estado:** Propuesto
- **Fecha:** 29/11/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

`GET /api/equipos` devuelve cada equipo con su `estado` y, si está reservado o prestado, su `persona` y su `devolucion`. El nombre es un dato de `equipos`; el estado, la persona y la fecha de devolución salen de las ocupaciones, que son datos de `prestamos`. `prestamos` ya depende de `equipos` para saber si un equipo existe, y las dependencias entre contextos no pueden formar un ciclo. Tampoco hay transacciones que crucen contextos.

## Opciones

1. **La lista la sirve `prestamos`.** Pide los equipos a `equipos` por su `index.ts` y les añade el estado a partir de sus ocupaciones. `equipos` solo guarda el id y el nombre.
2. **La lista la sirve `equipos`, que guarda también el estado.** `prestamos` tendría que escribir el estado en una colección de `equipos`, o `equipos` leer las ocupaciones de `prestamos`.
3. **Un solo contexto.** Equipos y préstamos juntos.

## Decisión

La opción 1. La opción 2 rompe la constitución (un contexto solo escribe en sus colecciones) o crea un ciclo de dependencias. La opción 3 mezcla dos partes del dominio con datos y reglas distintos: el inventario de equipos y lo que les pasa con el tiempo.

## Consecuencias

- La ruta `/api/equipos` está en dos contratos: `POST` en `equipos` y `GET` en `prestamos`.
- `equipos` expone en su `index.ts`, sin ruta HTTP, la lista de equipos (id y nombre) y la consulta de un equipo por su id.
- La respuesta del alta lleva `estado: "disponible"` como valor fijo: un equipo recién creado no tiene ocupación.
