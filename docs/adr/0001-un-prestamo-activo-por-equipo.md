# 0001. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 12/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan a la vez dos peticiones para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una tiene que salir bien y la otra tiene que recibir 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta: las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Documento del préstamo activo con el id del equipo.** La colección `prestamosActivos` tiene como mucho un documento por equipo, cuyo id es el del equipo. Pedir o prestar lo crea solo si no existe; si ya existe, la operación responde 409. Entregar lo cambia de reservado a prestado y devolverlo lo borra y cierra el préstamo en el historial.
2. **Transacción de Firestore sobre el estado del equipo.** Leer el estado del equipo y escribir el nuevo estado y el préstamo en la misma transacción.

## Decisión

La opción 1. La creación de un documento que no existe es atómica en Firestore, así que dos peticiones simultáneas nunca crean dos préstamos activos, sin depender de reintentos de transacción. Además, el contexto `prestamos` solo escribe en sus colecciones y no toca los datos de `equipos`, como pide la constitución.

## Consecuencias

- El estado de un equipo se deduce del documento de `prestamosActivos`: si no hay ninguno, está disponible.
- El puerto de persistencia tiene que ofrecer «crear si no existe». Si no lo ofrece, la tarea lo pide en vez de escribir con el cliente de la base.
- Los tests de aceptación lanzan dos peticiones a la vez y comprueban que solo una sale bien.
