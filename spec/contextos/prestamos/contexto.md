# Contexto «Préstamos»

## Propósito

Registra qué pasa con cada equipo a lo largo del tiempo: solicitudes, entregas, préstamos en el mostrador y devoluciones. Da a los empleados el estado de los equipos y a IT los préstamos vencidos y el historial de cada equipo.

## Modelo

- **Estado del equipo** (agregado, uno por equipo): `estado` (`disponible`, `reservado` o `prestado`) y, si está reservado o prestado, `persona` y `devolucion`, más el id del préstamo activo.
- **Préstamo** (entidad): `equipoId`, `persona`, `devolucion`, `estado` (`reservado`, `prestado` o `devuelto`) y el momento en que se creó.
- **Fecha de devolución** (objeto de valor): texto `AAAA-MM-DD` que es una fecha real.
- **Cuenta de IT**: un correo de la variable de entorno `CORREOS_IT`.

## Invariantes

- Todas las operaciones exigen un token de identidad de Google válido, con el correo verificado y emitido para el cliente OAuth de la aplicación; sin él, 401 «Inicia sesión con Google.». La persona de cada operación es el correo del token.
- Entregar, prestar en el mostrador, apuntar la devolución, ver los vencidos y ver el historial son solo de IT; cualquier otra cuenta recibe 403 «Solo IT puede hacer esto.».
- Un equipo no está reservado o prestado dos veces a la vez: de dos solicitudes o préstamos en el mostrador simultáneos sobre un equipo disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md)).
- Solo se pide o se presta en el mostrador un equipo disponible (409 «El equipo no está disponible»), solo se entrega uno reservado (409 «El equipo no está reservado») y solo se devuelve uno prestado (409 «El equipo no está prestado»).
- Un equipo inexistente responde 404 «No existe el equipo».
- La fecha de devolución tiene que existir (400 «La fecha de devolución no es válida»). En una solicitud no puede ser anterior a hoy en Madrid (400 «La fecha de devolución ya ha pasado»); en un préstamo en el mostrador, sí.
- Un préstamo está vencido cuando el equipo está prestado y su fecha de devolución es anterior a hoy en Madrid.
- Al devolver, el equipo vuelve a disponible sin persona ni fecha, y el préstamo queda devuelto.

## Persistencia

- `estadosEquipo/{equipoId}`: `estado`, `persona`, `devolucion` y `prestamoId`. Sin documento, el equipo está disponible.
- `prestamos/{id}`: `equipoId`, `persona`, `devolucion`, `estado` y `creadoEn`.

Solicitar, prestar en el mostrador, entregar y devolver escriben el estado y el préstamo en una sola transacción. Solo este contexto escribe en estas colecciones, a través del puerto de persistencia `lib/datos.ts`.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`, `Equipo`. Para saber qué equipos existen y leer su nombre.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): las rutas y los errores siguen la API fijada por el cliente.
- [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo, con una transacción sobre su estado.
