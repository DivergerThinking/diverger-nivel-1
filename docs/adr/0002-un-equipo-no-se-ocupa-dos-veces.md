# 0002. Un equipo tiene como mucho una ocupación

- **Estado:** Propuesto
- **Fecha:** 29/11/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan dos peticiones a la vez para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible». No basta con leer el estado y escribir después: las dos peticiones leerían «disponible» y las dos escribirían. Lo mismo pasa con dos entregas o dos devoluciones a la vez del mismo equipo.

## Opciones

1. **Transacción del puerto de persistencia.** Cada equipo ocupado tiene un documento de ocupación cuyo id es el id del equipo. La operación lee ese documento y escribe la ocupación y el préstamo del historial en la misma transacción (`almacen.transaccion` de `lib/datos.ts`): si otra transacción cambia lo leído, no se aplica nada y se repite.
2. **Documento que solo se crea si no existe.** La ocupación se crea con una escritura condicionada a que el documento no exista, sin transacción.

## Decisión

La opción 1. El puerto de persistencia del golden path ya ofrece transacciones y no ofrece una escritura «crear solo si no existe»; la opción 2 obligaría a cambiar el puerto o a usar el cliente de Firestore directamente, que la constitución prohíbe. Además, la entrega y la devolución cambian a la vez la ocupación y el préstamo del historial, y la transacción las deja siempre de acuerdo.

## Consecuencias

- La solicitud, el préstamo en el mostrador, la entrega y la devolución hacen sus lecturas y escrituras dentro de una transacción, con todas las lecturas antes de las escrituras.
- La transacción solo toca colecciones de `prestamos`. Que el equipo existe se comprueba antes, con `equipos`: los equipos no se borran, así que no hay carrera.
- Hay un test con dos peticiones simultáneas sobre el mismo equipo: una recibe 201 y la otra 409.
