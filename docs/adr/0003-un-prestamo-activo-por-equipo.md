# 0003. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 13/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan dos solicitudes o préstamos en el mostrador a la vez para el mismo equipo disponible, una sale bien y la otra recibe 409 «El equipo no está disponible»; nunca salen bien las dos. Comprobar el estado antes de escribir no basta.

## Opciones

1. **Transacción de Firestore sobre el estado del equipo.** Un documento por equipo en `estadosEquipo` (id = id del equipo) con su estado, persona, devolución y préstamo activo. Cada solicitud, entrega, préstamo y devolución lee ese documento y escribe el nuevo estado y el registro del historial en la misma transacción.
2. **Documento del préstamo activo creado solo si no existe.** Un documento por equipo cuyo id es el del equipo, creado con «crear si no existe» y borrado al devolver.

## Decisión

Opción 1, con la transacción del puerto de persistencia (`lib/datos.ts`): cubre a la vez la reserva, la entrega (reservado → prestado) y la devolución con la misma regla, y deja el historial coherente con el estado. La opción 2 resuelve el alta del préstamo, pero no los cambios de estado posteriores.

## Consecuencias

Todas las operaciones que cambian el estado de un equipo pasan por una transacción sobre su documento de `estadosEquipo`. Los tests de aceptación lanzan dos peticiones simultáneas y comprueban que solo una sale bien.
