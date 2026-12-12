# 0002. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 12/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan dos peticiones a la vez para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta: las dos peticiones leerían «disponible».

## Opciones

1. **Transacción de Firestore sobre el estado del equipo.** Un documento de estado por equipo (`estadosEquipo/{equipoId}`) que la transacción lee y, si está disponible, actualiza junto con el préstamo nuevo. Firestore repite o rechaza la transacción que pierde.
2. **Documento del préstamo activo con id del equipo.** Un documento `activos/{equipoId}` que solo se crea si no existe y se borra al devolver.

## Decisión

Opción 1. El mismo documento de estado sirve para listar los equipos con su persona y su fecha de devolución, para entregar y para devolver, y la transacción garantiza que de dos peticiones simultáneas solo una cambia el estado.

## Consecuencias

- Solicitar, prestar en el mostrador, entregar y devolver escriben el estado y el préstamo en una sola transacción del contexto `prestamos`, a través del puerto de persistencia.
- Hay un test de concurrencia que lanza dos peticiones a la vez y comprueba que exactamente una recibe 201.
- La opción 2 queda descartada: duplicaría el estado del equipo en dos colecciones.
