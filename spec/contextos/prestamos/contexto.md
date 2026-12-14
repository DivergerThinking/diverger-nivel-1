# Contexto «Préstamos»

## Propósito

Registra lo que pasa con cada equipo: solicitudes, entregas, préstamos en el mostrador y devoluciones. Sirve la lista de equipos con su estado, los préstamos vencidos y el historial de cada equipo.

## Modelo

- **Préstamo activo** (agregado, uno por equipo como mucho): `equipoId`, **estado** (`reservado` o `prestado`), **persona**, **fecha de devolución**.
- **Historial**: entradas de un equipo con **persona**, **fecha de devolución** y estado `reservado`, `prestado` o `devuelto`.
- **Estado** del equipo: `prestado` o `reservado` si tiene préstamo activo; `disponible` si no lo tiene.
- **Fecha de devolución**: texto `AAAA-MM-DD` que existe en el calendario; se devuelve igual. «Hoy» es el día en Madrid.

## Invariantes

- Un equipo no está reservado o prestado dos veces a la vez: de dos solicitudes o préstamos simultáneos sobre el mismo equipo disponible, uno sale bien y el otro recibe 409 con `{"error": "El equipo no está disponible"}` (concurrencia, [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md)).
- Solicitar o prestar un equipo reservado o prestado responde 409 con `{"error": "El equipo no está disponible"}`.
- Una solicitud exige la fecha de devolución (400 «Falta la fecha de devolución»), que sea una fecha real (400 «La fecha de devolución no es válida») y que no sea anterior a hoy (400 «La fecha de devolución ya ha pasado»).
- Un préstamo en el mostrador exige persona y fecha (400 «Faltan la persona o la fecha de devolución») y una fecha real (400 «La fecha de devolución no es válida»); admite fechas anteriores a hoy.
- Solo se entrega un equipo reservado (409 «El equipo no está reservado»), con la misma persona y fecha de la solicitud.
- Solo se apunta la devolución de un equipo prestado (409 «El equipo no está prestado»); el equipo vuelve a `disponible` sin persona ni fecha.
- Un equipo que no existe responde 404 con `{"error": "No existe el equipo"}`.
- Los vencidos son los equipos prestados con fecha de devolución anterior a hoy, del más antiguo al más reciente.
- El historial va del más reciente al más antiguo.
- Entregar, prestar en el mostrador, apuntar devoluciones, ver vencidos y ver el historial son solo de IT (403 «Solo IT puede hacer esto.»).

## Persistencia

- `prestamosActivos`: un documento por equipo con préstamo activo, con el id del equipo; se crea solo si no existe, en una transacción que también añade la entrada del historial. Entregar lo actualiza y devolver lo borra.
- `historial`: un documento por reserva o préstamo, con `equipoId`, `persona`, `devolucion`, `estado` y la fecha en que se creó, para ordenar.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`. Para listar los equipos con su nombre y saber si un equipo existe.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-inventario.md): la API sigue la que fija el inventario de IT.
- [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md): un equipo tiene como mucho una reserva o un préstamo activo.
- [ADR 0004](../../../docs/adr/0004-estado-del-equipo-en-prestamos.md): el estado del equipo lo sirve este contexto.
