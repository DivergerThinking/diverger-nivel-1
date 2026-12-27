# Contexto «Préstamos»

## Propósito

Guarda qué le pasa a cada **Equipo** con el tiempo: su **Estado del equipo**, a nombre de qué **Persona** está y hasta qué **Fecha de devolución**, y el **Historial** de sus préstamos. Sirve la lista de equipos con su estado, las solicitudes de los empleados y su anulación, las entregas, los préstamos en el mostrador, las devoluciones y los préstamos vencidos.

## Modelo

- **Estado del equipo** (agregado, uno por equipo): `estado` (`disponible`, `reservado` o `prestado`), `persona`, `devolucion` y el id del **Préstamo** en curso. Un equipo sin estado guardado está `disponible`.
- **Préstamo** (entidad): `equipoId`, `persona`, `devolucion`, `estado` (`reservado`, `prestado` o `devuelto`) y el momento en que empezó, para ordenar el **Historial**.
- **Fecha de devolución** (objeto valor): texto AAAA-MM-DD de un día que existe; se devuelve tal como llega. «Hoy» es el día en Madrid.

## Invariantes

- Un equipo no está nunca reservado o prestado dos veces a la vez: ante dos solicitudes o préstamos en el mostrador simultáneos sobre el mismo equipo disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible». (concurrencia, [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md))
- Una **Solicitud** solo se hace sobre un equipo disponible y con una fecha de devolución que no es anterior a hoy; deja el equipo `reservado` a nombre del correo de la sesión.
- Una **Anulación** solo se hace sobre un equipo `reservado`; en otro caso, 409 «El equipo no está reservado». Vuelve a `disponible` sin persona ni fecha, y la reserva anulada no aparece en el **Historial** ([ADR 0004](../../../docs/adr/0004-la-reserva-anulada-se-borra.md)).
- Una reserva solo la anula la **Persona** que la hizo, comparando su correo con el de la sesión sin distinguir mayúsculas; cualquier otra, también una **Cuenta de IT**, recibe 403 «Solo puede anular la reserva quien la hizo».
- Si la anulación y la entrega del mismo equipo llegan a la vez, una sale bien y la otra recibe 409 «El equipo no está reservado». (concurrencia, [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md))
- Solo se entrega un equipo `reservado`; pasa a `prestado` con la misma persona y fecha.
- Un **Préstamo en el mostrador** solo se hace sobre un equipo disponible; IT puede poner una fecha anterior a hoy.
- Solo se apunta la devolución de un equipo `prestado`; vuelve a `disponible` sin persona ni fecha.
- Un **Préstamo vencido** es un equipo `prestado` con fecha de devolución anterior a hoy en Madrid.
- Los **Días de retraso** de un préstamo vencido son los días naturales desde su fecha de devolución hasta hoy en Madrid: uno que vencía ayer lleva 1. Se restan días del calendario, no horas, para que el cambio de hora no altere la cuenta. Los calcula la pantalla de préstamos vencidos a partir de `devolucion`; no se guardan ni salen en la API.
- Entregar, prestar en el mostrador, apuntar devoluciones, ver los vencidos y ver el historial solo los hace una **Cuenta de IT**; cualquier otra recibe 403 «Solo IT puede hacer esto.».
- Las reglas de fecha se comprueban con un reloj que el código recibe, para que los tests no dependan del día.

## Persistencia

- Colección `estadosEquipo`: un documento por equipo, con id el del equipo.
- Colección `prestamos`: un documento por préstamo, con `equipoId`, `persona`, `devolucion`, `estado` y `inicio`. La anulación borra el documento de la reserva anulada.
- Solicitud, anulación, entrega, préstamo en el mostrador y devolución leen y escriben el estado del equipo y su préstamo en una sola transacción del puerto de persistencia.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`. Para listar los equipos con su nombre y saber si un equipo existe.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-inventario.md): la API sigue la que fija el inventario de IT.
- [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md): una transacción sobre el estado del equipo garantiza una sola reserva o préstamo.
- [ADR 0004](../../../docs/adr/0004-la-reserva-anulada-se-borra.md): anular una reserva la borra, con una operación propia que amplía la API del inventario.
