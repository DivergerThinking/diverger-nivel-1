# 0001. Un equipo no se reserva ni se presta dos veces a la vez

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo solo puede tener una reserva o un préstamo activo. Si llegan a la vez dos solicitudes, o una solicitud y un préstamo en el mostrador, para el mismo equipo disponible, una tiene que salir bien y la otra recibir 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta: las dos peticiones leerían «disponible».

## Opciones

1. **Transacción de Firestore sobre el estado del equipo.** El estado de préstamo de cada equipo es un documento cuyo id es el del equipo. La solicitud, la entrega, el préstamo y la devolución leen y escriben ese documento en una transacción, a través del puerto de persistencia; la transacción se reintenta si otro la cambió y entonces ve el estado nuevo.
2. **Documento del préstamo activo que solo se crea si no existe.** Un documento por equipo con el id del préstamo activo, creado con una operación de «crear si no existe»; la devolución lo borra.

## Decisión

Opción 1. Una sola transacción cubre los cuatro cambios de estado (disponible, reservado, prestado y de vuelta a disponible) y deja escrita a la vez la entrada del historial, sin depender de borrar y crear documentos.

## Consecuencias

- El puerto de persistencia (`lib/datos.ts`) tiene que ofrecer transacciones dentro de las colecciones del contexto `prestamos`.
- Los tests de aceptación prueban dos peticiones simultáneas sobre el mismo equipo y comprueban que solo una sale bien.
- La opción 2 queda descartada; si un día el estado se separa del historial, se puede revisar con otro ADR.
