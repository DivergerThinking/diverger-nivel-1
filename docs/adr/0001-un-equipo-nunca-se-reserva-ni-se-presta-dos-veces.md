# 0001. Un equipo nunca se reserva ni se presta dos veces a la vez

- **Estado:** Propuesto
- **Fecha:** 11/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo solo puede tener una reserva o un préstamo activo. Si llegan a la vez dos solicitudes, o una solicitud y un préstamo en el mostrador, para el mismo equipo disponible, una tiene que salir bien y la otra recibir 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta: las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Transacción de Firestore sobre la situación del equipo.** Un documento por equipo en la colección `situaciones` (id = id del equipo) con el estado, la persona y la devolución. Solicitar, prestar, entregar y devolver leen y escriben ese documento dentro de una transacción; la que pierde la carrera vuelve a leer, ve el equipo ocupado y responde 409.
2. **Documento del préstamo activo creado solo si no existe.** Un documento `prestamos_activos/{idEquipo}` que se crea con `create` y falla si ya existe. Resuelve bien la reserva y el préstamo en el mostrador, pero la entrega (reservado → prestado) y la devolución necesitan además actualizarlo y borrarlo con su propia comprobación.

## Decisión

Opción 1: una transacción de Firestore sobre el documento de situación de cada equipo, a través del puerto de persistencia del golden path. Cubre con el mismo mecanismo las cuatro transiciones (solicitud, préstamo, entrega y devolución) y deja el historial en la misma transacción.

## Consecuencias

- El puerto de persistencia tiene que ofrecer transacciones; los tests de concurrencia lanzan dos peticiones a la vez y comprueban que solo una devuelve 201.
- Cada transición añade o cierra su entrada del historial en la misma transacción, así el historial nunca se desincroniza del estado.
- La opción 2 queda descartada; si Firestore se cambiara por otra base, el adaptador tiene que dar la misma garantía.
