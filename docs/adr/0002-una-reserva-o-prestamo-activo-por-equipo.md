# 0002. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 18/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez, aunque lleguen a la vez dos solicitudes, dos préstamos en el mostrador o una solicitud y un préstamo: una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta, porque las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Transacción sobre el estado del equipo.** Un documento `estadosDeEquipo/{equipoId}` guarda la reserva o el préstamo activo. La solicitud, el préstamo, la entrega y la devolución leen y escriben ese documento en una transacción del puerto de persistencia (`lib/datos.ts`), que se repite o falla si otra la cambia antes.
2. **Crear el documento solo si no existe.** Un documento cuyo id es el del equipo, que se crea solo si no existe y se borra al devolver.

## Decisión

La opción 1. La transacción del puerto de persistencia cubre también la entrega (reservado → prestado) y la devolución (prestado → disponible), que cambian un documento que ya existe, y en la misma transacción se escribe el registro del historial. La opción 2 solo resuelve el alta del préstamo.

## Consecuencias

- Toda operación que cambia el estado de un equipo pasa por la misma transacción, y en ella todas las lecturas van antes que las escrituras.
- Hay un test que lanza dos solicitudes a la vez sobre el mismo equipo y comprueba que solo una sale bien.
