# Contexto «Préstamos»

## Propósito

Lleva lo que pasa con cada equipo a lo largo del tiempo: solicitudes, entregas, préstamos en el mostrador y devoluciones, el estado actual de cada equipo, los préstamos vencidos y el historial. Garantiza que un equipo nunca está reservado o prestado dos veces a la vez.

## Modelo

- **Estado del equipo** (agregado, uno por equipo): `disponible`, `reservado` o `prestado`; si está reservado o prestado, también la persona, la fecha de devolución y el préstamo activo.
- **Préstamo** (entidad): equipo, persona, fecha de devolución y estado (`reservado`, `prestado` o `devuelto`). Nace con una solicitud (reservado) o con un préstamo en el mostrador (prestado).
- **Fecha de devolución** (objeto de valor): texto `AAAA-MM-DD` de una fecha que existe.
- **Préstamo vencido**: equipo prestado cuya fecha de devolución es anterior a hoy en Madrid.
- **Historial**: los préstamos de un equipo, del más reciente al más antiguo.

## Invariantes

- Todas las operaciones exigen sesión con un token de identidad de Google válido, con el correo verificado y emitido para el cliente OAuth de la aplicación; sin él responden 401 con «Inicia sesión con Google.». La persona de cada operación es el correo del token.
- Entregar, prestar en el mostrador, apuntar la devolución, ver los vencidos y ver el historial son solo de IT (cuentas de `CORREOS_IT`, sin distinguir mayúsculas); las demás cuentas reciben 403 con «Solo IT puede hacer esto.».
- Un equipo no está reservado o prestado dos veces a la vez: de dos solicitudes o préstamos en el mostrador simultáneos sobre el mismo equipo disponible, uno sale bien y el otro recibe 409 con «El equipo no está disponible» (concurrencia, [ADR 0003](../../../docs/adr/0003-un-prestamo-activo-por-equipo.md)).
- La fecha de devolución es una fecha real con formato `AAAA-MM-DD` y se devuelve igual; si no, 400 con «La fecha de devolución no es válida».
- Quien pide un equipo no pone una fecha anterior a hoy en Madrid (400 «La fecha de devolución ya ha pasado»); IT sí puede al prestar en el mostrador.
- Una solicitud sin fecha recibe 400 «Falta la fecha de devolución»; un préstamo en el mostrador sin persona o sin fecha recibe 400 «Faltan la persona o la fecha de devolución».
- Un equipo que no existe recibe 404 «No existe el equipo».
- Solo se entrega un equipo reservado (si no, 409 «El equipo no está reservado»), que pasa a prestado con la misma persona y devolución; solo se devuelve un equipo prestado (si no, 409 «El equipo no está prestado»), que pasa a disponible sin persona ni devolución.
- Los vencidos son solo equipos prestados con devolución anterior a hoy en Madrid, del más antiguo al más reciente.

## Persistencia

- `estadosEquipo`: un documento por equipo (id = id del equipo) con `estado`, `persona`, `devolucion` y `prestamoActivo`. Sin documento, el equipo está disponible.
- `prestamos`: un documento por préstamo con `equipoId`, `persona`, `devolucion`, `estado` y la fecha de creación, para el historial.
- Cada cambio de estado lee y escribe el documento de `estadosEquipo` y el préstamo en una misma transacción del puerto `lib/datos.ts`.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`. Para saber si un equipo existe y leer su id y su nombre al listar los equipos, los vencidos y el historial.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): las rutas y los errores siguen la API fijada por el cliente.
- [ADR 0003](../../../docs/adr/0003-un-prestamo-activo-por-equipo.md): una transacción sobre el estado de cada equipo.
