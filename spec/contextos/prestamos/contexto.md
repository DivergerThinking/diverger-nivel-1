# Contexto «Préstamos»

## Propósito

Registra lo que pasa con cada equipo a lo largo del tiempo: las solicitudes de los empleados, las entregas, los préstamos en el mostrador y las devoluciones. Sabe en qué estado está cada equipo, qué préstamos han vencido y el historial de cada equipo.

## Modelo

- **Estado del equipo** (agregado, uno por equipo): `estado` (`disponible`, `reservado` o `prestado`), `persona` y `fecha de devolución` cuando está reservado o prestado, y el id del préstamo activo.
- **Préstamo** (entidad): `idEquipo`, `persona`, `fecha de devolución`, `estado` (`reservado`, `prestado` o `devuelto`) y el momento en que empezó.
- **Fecha de devolución** (objeto de valor): texto `AAAA-MM-DD` de una fecha que existe.

## Invariantes

- Un equipo no está reservado o prestado dos veces a la vez: de dos solicitudes o préstamos en el mostrador simultáneos sobre el mismo equipo disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md)).
- Solicitar o prestar en el mostrador solo es posible con el equipo disponible; entregar, solo reservado (409 «El equipo no está reservado»); apuntar la devolución, solo prestado (409 «El equipo no está prestado»).
- La fecha de devolución es una fecha real en formato `AAAA-MM-DD` y se devuelve igual; si no, 400 «La fecha de devolución no es válida».
- En una solicitud la fecha de devolución no es anterior a hoy en Madrid (400 «La fecha de devolución ya ha pasado»); en el mostrador sí puede serlo.
- La entrega conserva la persona y la fecha de la solicitud.
- Un préstamo vence cuando está prestado y su fecha de devolución es anterior a hoy en Madrid.
- Las operaciones «Solo IT» (entregar, prestar en el mostrador, devolver, vencidos e historial) responden 403 «Solo IT puede hacer esto.» a cuentas que no están en `CORREOS_IT`, comparando los correos sin distinguir mayúsculas.
- Toda ruta exige un token de identidad de Google con el correo verificado y emitido para el cliente OAuth de la aplicación; si no, 401 «Inicia sesión con Google.». La persona de cada operación es el correo del token.

## Persistencia

- `estadosEquipo/{idEquipo}`: estado, persona, fecha de devolución e id del préstamo activo.
- `prestamos/{id}`: los préstamos del historial.
- Solicitar, prestar, entregar y devolver escriben las dos colecciones en una transacción (ADR 0001). Sin documento en `estadosEquipo`, un equipo está disponible.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`. Para listar los equipos con su nombre y saber si un equipo existe (404 «No existe el equipo»).

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md): exclusión de préstamos simultáneos con una transacción sobre el estado del equipo.
- [ADR 0002](../../../docs/adr/0002-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente, incluida `GET /api/equipos`.
