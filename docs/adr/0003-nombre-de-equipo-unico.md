# 0003. El nombre de un equipo es único con un documento por nombre normalizado

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final. Dos altas simultáneas con « portátil 07 » y «Portátil 07» no pueden salir bien las dos.

## Opciones

1. **Transacción que crea el equipo y un documento `nombresEquipo/{nombreNormalizado}`.** Si el documento del nombre ya existe, la transacción falla con 409.
2. **Consulta por nombre normalizado antes de crear.** Sencilla, pero dos altas a la vez pasan las dos la consulta.

## Decisión

Opción 1: la clave del nombre normalizado (sin espacios extremos y en minúsculas) garantiza la unicidad aunque las altas lleguen a la vez.

## Consecuencias

- El contexto `equipos` escribe en dos colecciones dentro de una transacción: `equipos` y `nombresEquipo`.
- Los tests prueban el 409 «Ya hay un equipo con ese nombre» con mayúsculas y espacios distintos.
