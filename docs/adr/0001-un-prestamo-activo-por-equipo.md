# 0001. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan dos peticiones a la vez para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta: las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Transacción de Firestore sobre el estado del equipo.** Un documento por equipo en `estadosEquipo`, con id el del equipo, que guarda el estado, la persona, la fecha de devolución y el préstamo activo. Solicitar, prestar, entregar y devolver leen y escriben ese documento en la misma transacción, junto con el préstamo del historial.
2. **Documento de préstamo activo creado solo si no existe.** Un documento `prestamosActivos/{idEquipo}` que se crea con `create` (falla si ya existe) y se borra al devolver.

## Decisión

Opción 1: la transacción sobre `estadosEquipo/{idEquipo}`. Cubre en una sola escritura atómica las cuatro transiciones (disponible → reservado → prestado → disponible y disponible → prestado), mantiene el historial coherente y se expresa con el puerto de persistencia del golden path. La opción 2 resuelve la exclusión al crear, pero la entrega y la devolución seguirían necesitando una transacción para el historial.

## Consecuencias

- Todas las operaciones que cambian el estado de un equipo pasan por una transacción del contexto `prestamos`.
- Los tests de aceptación lanzan dos peticiones simultáneas y comprueban que exactamente una recibe 409.
- El puerto de persistencia debe ofrecer transacciones; los dobles de los tests también.
