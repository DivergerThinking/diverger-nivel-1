# Contexto «Préstamos»

## Propósito

Lleva el ciclo de cada préstamo: un empleado pide un equipo disponible, IT lo entrega o lo presta en el mostrador y apunta su devolución. Muestra los equipos con su estado, los préstamos vencidos y el historial de cada equipo, y garantiza que un equipo nunca se reserva ni se presta dos veces a la vez.

## Modelo

- **Préstamo** (agregado): `id`, `equipoId`, `persona` (correo), `devolucion` (`AAAA-MM-DD`), `estado` (`reservado`, `prestado` o `devuelto`) y el momento en que se creó.
- **Préstamo activo**: el préstamo reservado o prestado de un equipo.
- **Estado del equipo** (valor): `disponible` sin préstamo activo; si no, el estado del préstamo activo, con su persona y su fecha de devolución.
- **Fecha de devolución** (valor): texto `AAAA-MM-DD` de una fecha que existe; se devuelve igual que llega.

## Invariantes

- Un equipo tiene como mucho un préstamo activo: con dos peticiones a la vez sobre el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una sale bien y la otra recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0003](../../../docs/adr/0003-un-prestamo-activo-por-equipo.md)).
- Solicitud: la persona es el correo del token; el equipo queda reservado. Errores: 400 «Falta la fecha de devolución», 400 «La fecha de devolución no es válida» si no es una fecha real, 400 «La fecha de devolución ya ha pasado» si es anterior a hoy, 404 «No existe el equipo», 409 «El equipo no está disponible».
- Entrega: solo de un equipo reservado, que pasa a prestado con la misma persona y fecha. Errores: 404 «No existe el equipo», 409 «El equipo no está reservado».
- Préstamo en el mostrador: solo de un equipo disponible; admite una fecha anterior a hoy. Errores: 400 «Faltan la persona o la fecha de devolución», 400 «La fecha de devolución no es válida», 404 «No existe el equipo», 409 «El equipo no está disponible».
- Devolución: solo de un equipo prestado; queda disponible, sin persona ni fecha. Errores: 404 «No existe el equipo», 409 «El equipo no está prestado».
- Vencidos: los préstamos prestados con fecha de devolución anterior a hoy, del más antiguo al más reciente.
- Historial: los préstamos del equipo, del más reciente al más antiguo. Error: 404 «No existe el equipo».
- «Hoy» es el día en Madrid (zona `Europe/Madrid`).
- Entrega, préstamo en el mostrador, devolución, vencidos e historial son solo de IT; cualquier otra cuenta recibe 403 «Solo IT puede hacer esto.».
- Sin un token válido, 401 «Inicia sesión con Google.» (lo comprueba la plantilla para todas las rutas).

## Persistencia

- `prestamos_prestamos/<id>`: cada préstamo con su estado.
- `prestamos_activos/<id del equipo>`: el id del préstamo activo del equipo. La solicitud y el préstamo en el mostrador lo crean en una transacción solo si no existe; la entrega y la devolución lo leen y cambian en otra.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`, `esCuentaDeIT`, `Equipo`. Para saber si un equipo existe, leer su nombre, listar los equipos y saber si la cuenta es de IT.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): las rutas y los errores son los de la API fijada por el cliente.
- [ADR 0003](../../../docs/adr/0003-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo, con una transacción sobre `prestamos_activos`.
- [ADR 0004](../../../docs/adr/0004-listado-de-equipos-en-prestamos.md): este contexto sirve `GET /api/equipos` con el estado de cada equipo.
