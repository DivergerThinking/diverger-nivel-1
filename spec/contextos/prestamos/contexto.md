# Contexto «Préstamos»

## Propósito

Lleva el estado de préstamo de cada equipo: solicitudes de los empleados, entregas, préstamos en el mostrador y devoluciones de IT, los préstamos vencidos y el historial. También sirve la lista de equipos con su estado, porque el estado es suyo.

## Modelo

- **Estado de préstamo** (agregado, uno por equipo): `estado` (`disponible`, `reservado` o `prestado`) y, si no está disponible, `persona` y `devolucion`.
- **Préstamo** (entidad del historial): `persona`, `devolucion`, `estado` (`reservado`, `prestado` o `devuelto`) y el momento en que empezó.
- **Fecha de devolución** (objeto valor): texto `AAAA-MM-DD` que es una fecha real.

## Invariantes

- Un equipo nunca está reservado ni prestado dos veces a la vez; con dos peticiones simultáneas, una sale bien y la otra recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0001](../../../docs/adr/0001-un-equipo-no-se-reserva-ni-presta-dos-veces.md)).
- Solo se pide o se presta un equipo disponible (409 «El equipo no está disponible»); solo se entrega uno reservado (409 «El equipo no está reservado»); solo se devuelve uno prestado (409 «El equipo no está prestado»).
- La fecha de devolución es `AAAA-MM-DD` y existe (400 «La fecha de devolución no es válida»). Quien pide un equipo no pone una fecha anterior a hoy (400 «La fecha de devolución ya ha pasado»); IT sí puede en el mostrador.
- «Hoy» es el día en Madrid.
- La entrega conserva la persona y la fecha de la solicitud; la devolución deja el equipo disponible sin persona ni fecha.
- Un préstamo vencido es un equipo prestado con fecha de devolución anterior a hoy; se listan del más antiguo al más reciente.
- El historial de un equipo va del préstamo más reciente al más antiguo.
- La persona de una solicitud es el correo del token. Entrega, préstamo en el mostrador, devolución, vencidos e historial son solo de IT (403 «Solo IT puede hacer esto.»).
- Toda operación exige sesión con el token de identidad de Google; sin él, 401 «Inicia sesión con Google.».

## Persistencia

- `estadosPrestamo`: un documento por equipo, con el id del equipo, con su estado, persona y fecha de devolución.
- `prestamos`: una entrada de historial por préstamo, con el id del equipo.

Cada cambio de estado y su entrada de historial se escriben en una transacción a través del puerto `lib/datos.ts`.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`. Para saber si un equipo existe (404 «No existe el equipo») y leer su nombre en la lista y en los vencidos.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-equipo-no-se-reserva-ni-presta-dos-veces.md): transacción sobre el estado de préstamo de cada equipo.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): las rutas y los errores siguen la API fijada por el cliente.
