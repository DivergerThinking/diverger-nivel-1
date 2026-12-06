# 0001. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 06/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan dos peticiones a la vez para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta: las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Transacción de Firestore sobre el estado del equipo.** Un documento por equipo en `estadosEquipo`, con el id del equipo, guarda el estado actual (`disponible`, `reservado` o `prestado`), la persona y la fecha de devolución. Solicitar, prestar, entregar y devolver leen ese documento y escriben el nuevo estado y la entrada del historial en la misma transacción; Firestore reintenta o rechaza la que llega tarde y esa recibe 409.
2. **Documento del préstamo activo con id del equipo.** Un documento en `prestamosActivos` cuyo id es el del equipo, que solo se crea si no existe (`create`); devolver lo borra.

## Decisión

Opción 1. Cubre con un solo mecanismo las cuatro transiciones (reservar, prestar, entregar, devolver), que además comprueban el estado de partida («no está reservado», «no está prestado»), y deja el historial coherente con el estado porque se escriben juntos. La opción 2 resuelve la creación pero obliga a coordinar aparte el resto de transiciones y el historial.

## Consecuencias

- Toda escritura del estado de un equipo pasa por una transacción del puerto de persistencia de `lib/datos.ts`.
- Los tests de aceptación de peticiones simultáneas lanzan las dos peticiones a la vez y comprueban que una recibe 201 y la otra 409.
- La transacción no cruza contextos: el estado y el historial son colecciones de `prestamos`.
