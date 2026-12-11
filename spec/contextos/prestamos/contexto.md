# Contexto «Préstamos»

## Propósito

Registra qué pasa con cada equipo a lo largo del tiempo: las solicitudes, las entregas, los préstamos de mostrador y las devoluciones. Da el estado de cada equipo, los préstamos vencidos y el historial de cada equipo.

## Modelo

- **Préstamo** (agregado): `id`, `equipoId`, `persona` (correo), `devolucion` (fecha de devolución, texto `AAAA-MM-DD`), `estado` (`reservado`, `prestado` o `devuelto`) y `creado` (momento en que se hizo, para ordenar el historial).
- **Ocupación** (entidad): el préstamo activo de un equipo, con id el del equipo y el `prestamoId`.
- **Estado del equipo** (objeto de valor): `disponible` sin ocupación; si no, el estado de su préstamo activo, con `persona` y `devolucion`.
- **Fecha de devolución** (objeto de valor): texto `AAAA-MM-DD` que es una fecha que existe; se devuelve igual que llega.

## Invariantes

- Un equipo no está reservado ni prestado dos veces a la vez. Si llegan a la vez dos solicitudes o préstamos de mostrador para el mismo equipo disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible» (concurrencia) [ADR 0001](../../../docs/adr/0001-un-equipo-ocupado-una-sola-vez.md).
- Solo se pide o se presta un equipo `disponible`; si está reservado o prestado, 409 «El equipo no está disponible».
- La solicitud exige fecha de devolución: sin ella, 400 «Falta la fecha de devolución»; si no es una fecha real, 400 «La fecha de devolución no es válida»; si es anterior a hoy, 400 «La fecha de devolución ya ha pasado».
- El préstamo de mostrador exige persona y fecha de devolución: si falta alguna, 400 «Faltan la persona o la fecha de devolución»; si la fecha no es real, 400 «La fecha de devolución no es válida». Puede ser anterior a hoy.
- Solo se entrega un equipo `reservado` (si no, 409 «El equipo no está reservado») y pasa a `prestado` con la misma persona y fecha.
- Solo se apunta la devolución de un equipo `prestado` (si no, 409 «El equipo no está prestado»); el equipo vuelve a `disponible` sin persona ni fecha y el préstamo queda `devuelto`.
- Un equipo que no existe responde 404 «No existe el equipo».
- «Hoy» es el día en Madrid. Un préstamo vencido es un préstamo `prestado` con fecha de devolución anterior a hoy; los vencidos salen del más antiguo al más reciente.
- El historial de un equipo sale del préstamo más reciente al más antiguo.
- Entregar, prestar en el mostrador, apuntar devoluciones, ver los vencidos y ver el historial son solo de IT: cualquier otra cuenta recibe 403 «Solo IT puede hacer esto.». Ver los equipos y pedir uno es de todos. Sin sesión válida, 401 «Inicia sesión con Google.».

## Persistencia

- `prestamos_prestamos`: un documento por préstamo: `{ id, equipoId, persona, devolucion, estado, creado }`.
- `prestamos_ocupaciones`: como mucho un documento por equipo, con id el del equipo: `{ prestamoId }`.
- Solicitud y préstamo de mostrador: una transacción que lee `prestamos_ocupaciones/<equipoId>` y, si no existe, guarda la ocupación y el préstamo.
- Entrega y devolución: una transacción que lee la ocupación y su préstamo y cambia el estado; la devolución borra la ocupación.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`, `Equipo`. Para saber si un equipo existe, leer su nombre y listar los equipos con su estado.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-equipo-ocupado-una-sola-vez.md): un documento de ocupación por equipo dentro de una transacción.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
- [ADR 0004](../../../docs/adr/0004-estado-de-los-equipos-en-prestamos.md): la lista de equipos con su estado está en este contexto.
