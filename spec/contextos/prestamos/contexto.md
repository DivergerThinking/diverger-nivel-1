# Contexto «Préstamos»

## Propósito

Registra lo que pasa con cada equipo a lo largo del tiempo: solicitudes, entregas, préstamos en el mostrador y devoluciones. Da el estado de cada equipo, los préstamos vencidos y el historial.

## Modelo

- **Estado del equipo** (agregado, uno por equipo): `disponible`, `reservado` o `prestado`; si está reservado o prestado, la `persona` y la `fecha de devolución`, y el id del préstamo activo.
- **Préstamo** (entidad): `id`, `equipoId`, `persona`, `fecha de devolución`, `estado` (`reservado`, `prestado` o `devuelto`) y el momento en que se creó.
- **Fecha de devolución** (objeto de valor): texto `AAAA-MM-DD` de una fecha que existe.

## Invariantes

- Un equipo no está reservado o prestado dos veces a la vez; con dos peticiones a la vez sobre el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0002](../../../docs/adr/0002-una-reserva-o-prestamo-activo-por-equipo.md)).
- Una solicitud deja el equipo reservado a nombre del correo del token, con su fecha de devolución.
- La fecha de devolución tiene que existir («2026-02-30» no vale): si no, 400 «La fecha de devolución no es válida».
- Quien pide un equipo no puede poner una fecha anterior a hoy en Madrid: 400 «La fecha de devolución ya ha pasado». IT sí puede al prestar en el mostrador.
- Solo se entrega un equipo reservado (409 «El equipo no está reservado»), que pasa a prestado con la misma persona y fecha.
- Solo se apunta la devolución de un equipo prestado (409 «El equipo no está prestado»), que vuelve a disponible sin persona ni fecha.
- Un préstamo vencido es un equipo prestado cuya fecha de devolución es anterior a hoy en Madrid; los reservados no vencen.
- Un equipo que no existe responde 404 «No existe el equipo».
- Entregar, prestar en el mostrador, apuntar devoluciones, ver los vencidos y ver el historial son solo de IT: cualquier otra cuenta recibe 403 «Solo IT puede hacer esto.».

## Persistencia

- `estadosDeEquipo`: un documento por equipo con su estado, persona, fecha de devolución y préstamo activo.
- `prestamos`: un documento por préstamo, con su estado, para el historial.
- La solicitud, el préstamo en el mostrador, la entrega y la devolución leen y escriben `estadosDeEquipo` y `prestamos` en una sola transacción del puerto de persistencia, con todas las lecturas antes que las escrituras.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`, `Equipo`. Para listar los equipos con su nombre y saber si un equipo existe.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): las rutas y los errores siguen la API fijada por el cliente.
- [ADR 0002](../../../docs/adr/0002-una-reserva-o-prestamo-activo-por-equipo.md): una reserva o préstamo activo por equipo, con una transacción sobre su estado.
