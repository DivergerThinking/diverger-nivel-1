# 0001. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 07/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan dos peticiones a la vez para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado y después escribir no basta: las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Transacción de Firestore sobre el préstamo activo del equipo.** Un documento por equipo en `prestamosActivos`, con el id del equipo. La solicitud y el préstamo en el mostrador leen ese documento y lo crean en la misma transacción solo si no existe; la entrega y la devolución lo cambian o lo borran en una transacción.
2. **Creación condicional sin transacción.** El mismo documento por equipo, creado con una operación «crear si no existe»; la segunda petición falla porque el documento ya existe.

## Decisión

La opción 1. La creación condicional resuelve la solicitud y el préstamo, pero la entrega y la devolución también leen y cambian el estado, y además escriben en el historial: una sola transacción del puerto de persistencia (`lib/datos.ts`) cubre los cuatro casos de la misma forma y deja el historial coherente con el estado.

## Consecuencias

- El estado del equipo (`disponible`, `reservado`, `prestado`) se deriva de su préstamo activo: sin documento, está disponible.
- Toda escritura sobre un préstamo pasa por una transacción del contexto `prestamos`, que solo escribe en sus colecciones.
- Hace falta un test de concurrencia que lance dos peticiones a la vez y compruebe un 201 y un 409.
