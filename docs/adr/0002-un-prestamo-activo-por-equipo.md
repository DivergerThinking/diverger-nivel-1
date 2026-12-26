# 0002. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 26/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez, ni siquiera si llegan a la vez dos solicitudes, dos préstamos en el mostrador o una de cada. Comprobar el estado antes de escribir no basta: las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Transacción de Firestore sobre el estado del equipo.** Cada equipo tiene un documento de estado en `estadosEquipo/{equipoId}`. La solicitud, el préstamo, la entrega y la devolución leen ese documento y escriben el nuevo estado y la entrada del historial en la misma transacción; si otra transacción lo cambió entretanto, Firestore la repite y la segunda ve el equipo ocupado.
2. **Documento del préstamo activo con el id del equipo.** `prestamosActivos/{equipoId}` se crea solo si no existe; la devolución lo borra.

## Decisión

Opción 1. Además de impedir dos reservas, cada operación cambia el estado y el historial a la vez, y la entrega y la devolución también dependen del estado anterior. Una transacción cubre todos esos pasos; con la opción 2 la entrega y el historial necesitarían otra escritura que podría quedar a medias.

## Consecuencias

- El contexto `prestamos` usa transacciones del puerto de persistencia (`lib/datos.ts`), solo sobre sus colecciones.
- Los tests lanzan dos peticiones a la vez y comprueban que una recibe 201 y la otra 409 «El equipo no está disponible».
