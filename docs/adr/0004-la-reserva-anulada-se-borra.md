# 0004. Anular una reserva la borra, con una operación propia

- **Estado:** Propuesto
- **Fecha:** 27/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Quien reserva un equipo puede renunciar a él antes de que IT se lo entregue. La API que fija el inventario de IT (ADR 0001) no tiene esa operación, y sus estados del historial son solo `reservado`, `prestado` y `devuelto`. Hay que decidir cómo se ofrece la anulación y qué queda de la reserva anulada.

## Opciones

1. **Operación nueva que borra la reserva.** `POST /api/equipos/{id}/anulacion` deja el equipo `disponible` y borra el préstamo de esa reserva en la misma transacción.
2. **Operación nueva que marca la reserva como anulada.** El préstamo se conserva con un estado `anulado`, que saldría en el historial o habría que filtrar.

## Decisión

Opción 1. El equipo no llegó a salir de IT, así que la reserva anulada no es un préstamo que el historial tenga que contar. Un estado `anulado` añadiría al historial un valor que el inventario de IT no conoce. La operación nueva sigue la forma de las del cliente (ruta bajo `/api/equipos/{id}/` y errores `{"error": "<mensaje>"}`) y no cambia ninguna de las suyas.

## Consecuencias

- El contrato de `prestamos` pasa de 1.0.0 a 1.1.0: solo añade `prestamos.anularReserva`, y es compatible.
- La anulación usa la transacción del ADR 0002: lee el estado del equipo, comprueba que está reservado y de quién es, lo deja disponible y borra el préstamo. Frente a una entrega simultánea, solo una sale bien.
- No queda registro de quién reservó y anuló. Si IT lo necesita, hará falta otro ADR que sustituya a este.
