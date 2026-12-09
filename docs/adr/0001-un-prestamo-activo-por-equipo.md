# 0001. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan dos peticiones a la vez para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta: las dos peticiones pueden leer «disponible» antes de que ninguna escriba.

## Opciones

1. **Documento de préstamo activo por equipo.** La colección `prestamosActivos` tiene como mucho un documento por equipo, cuyo id es el del equipo. La solicitud y el préstamo en el mostrador lo crean dentro de una transacción de Firestore que falla si ya existe. La entrega lo actualiza y la devolución lo borra.
2. **Transacción sobre un campo de estado.** Cada préstamo es un documento con id propio, y una transacción lee todos los préstamos activos del equipo antes de crear uno nuevo.

## Decisión

Opción 1. El id del documento es la propia regla: Firestore no deja crear dos documentos con el mismo id, así que la unicidad no depende de una consulta dentro de la transacción. Es la opción más simple de probar con peticiones en paralelo.

## Consecuencias

- La misma transacción escribe también la entrada del historial del equipo, que vive en el mismo contexto.
- La lista de vencidos se lee de `prestamosActivos` filtrando por estado `prestado` y fecha de devolución anterior a hoy en Madrid.
- Los tests de concurrencia lanzan las peticiones en paralelo contra el emulador o el adaptador de persistencia y comprueban que exactamente una sale bien.
