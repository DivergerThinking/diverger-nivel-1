# 0002. Un equipo tiene como mucho un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 06/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan dos peticiones a la vez para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado y después escribir no basta: las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Documento del préstamo activo con el id del equipo.** La colección `prestamosActivos` tiene como mucho un documento por equipo, cuyo id es el id del equipo. Solicitar o prestar lo crea con una operación «crear solo si no existe» dentro de una transacción de Firestore que también añade la entrada del historial; si ya existe, la operación falla y se responde 409.
2. **Campo de estado en el documento del equipo.** Una transacción de Firestore lee el estado del equipo y lo cambia a `reservado` o `prestado` si sigue `disponible`.

## Decisión

Opción 1. La unicidad la garantiza la propia clave del documento, sin depender de reintentos de la transacción, y el estado del préstamo vive en el contexto `prestamos`, que es quien lo escribe; el contexto `equipos` no cambia cuando se presta un equipo. La opción 2 obligaría a `prestamos` a escribir en la colección de `equipos`, y la constitución prohíbe que un contexto escriba en las colecciones de otro.

## Consecuencias

- Entregar actualiza el documento activo de `reservado` a `prestado`; devolver lo borra y marca la entrada del historial como `devuelto`, en la misma transacción.
- El puerto de persistencia (`lib/datos.ts`) tiene que ofrecer «crear si no existe» dentro de una transacción.
- Los tests de aceptación lanzan peticiones simultáneas y comprueban que solo una sale bien.
