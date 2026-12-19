# 0002. El nombre de un equipo es único con un índice por nombre normalizado

- **Estado:** Propuesto
- **Fecha:** 19/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos equipos no pueden tener el mismo nombre, sin distinguir mayúsculas ni espacios al principio o al final. Comprobarlo con una lectura antes de escribir no basta: dos altas a la vez con « portátil 07 » y «Portátil 07» pasarían las dos.

## Opciones

1. **Documento índice por nombre normalizado.** En una transacción se lee `equipos_nombres/<nombre normalizado>`; si existe, 409; si no, se crean ese documento y el equipo.
2. **Listar todos los equipos y comparar.** Sencillo, pero no es atómico frente a dos altas a la vez y crece con el inventario.

## Decisión

Opción 1, con la transacción del puerto de persistencia (`Almacen.transaccion`). La normalización es quitar los espacios del principio y del final y pasar a minúsculas.

## Consecuencias

- La colección `equipos_nombres` solo la escribe el contexto `equipos`, en la misma transacción que el equipo.
- Hay un test de dos altas simultáneas con nombres que solo difieren en mayúsculas y espacios.
