# 0001. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan a la vez dos peticiones para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible». No basta con leer el estado y escribir después: dos peticiones simultáneas leerían las dos «disponible».

## Opciones

1. **Transacción de Firestore.** Un documento de estado por equipo en la colección `estadosEquipo` (id = id del equipo). La solicitud, el préstamo, la entrega y la devolución leen ese documento y escriben el nuevo estado y la línea del historial dentro de la misma transacción; Firestore reintenta o rechaza la que pierde.
2. **ID del préstamo activo.** Un documento `prestamosActivos/{idEquipo}` que solo se crea si no existe (`create`), y se borra al devolver.

## Decisión

Opción 1. La transacción cubre también la entrega (reservado → prestado) y la devolución (prestado → disponible), que cambian un estado existente y no solo lo crean, y deja el estado y el historial siempre de acuerdo. La transacción no cruza contextos: solo escribe colecciones de `prestamos`.

## Consecuencias

- Toda operación que cambia el estado de un equipo pasa por una transacción del puerto de persistencia (`lib/datos.ts`).
- Los tests de aceptación lanzan dos peticiones a la vez contra el mismo equipo y comprueban un 201 y un 409.
- La opción 2 queda descartada: obligaría a mantener a mano la coherencia con el historial.
