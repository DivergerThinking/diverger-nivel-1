# Contexto «Préstamos»

## Propósito

Lleva el estado de cada equipo (disponible, reservado o prestado), las solicitudes de los empleados, las entregas, los préstamos en el mostrador, las devoluciones, los préstamos vencidos y el historial de cada equipo.

## Modelo

- **Préstamo activo** (agregado): id del equipo, estado (`reservado` o `prestado`), persona, fecha de devolución, id de su entrada de historial.
- **Historial** (entidad): por equipo, una entrada por préstamo con persona, fecha de devolución, estado (`reservado`, `prestado` o `devuelto`) y fecha de alta.
- **Fecha de devolución** (objeto valor): texto `AAAA-MM-DD` que tiene que existir.
- **Estado del equipo**: `disponible` cuando no tiene préstamo activo; si no, el estado de su préstamo activo.

## Invariantes

- Toda operación exige un token de identidad de Google válido, con el correo verificado y emitido para el cliente OAuth de la aplicación; si no, 401 «Inicia sesión con Google.».
- Entregar, prestar en el mostrador, apuntar la devolución, ver los vencidos y ver el historial son solo de IT; las demás cuentas reciben 403 «Solo IT puede hacer esto.».
- Un equipo tiene como mucho un préstamo activo: de dos solicitudes o préstamos simultáneos, uno sale bien y el otro recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md)).
- Quien pide un equipo no puede poner una fecha de devolución anterior a hoy en Madrid (400 «La fecha de devolución ya ha pasado»); IT sí puede al prestar en el mostrador.
- Una fecha que no existe recibe 400 «La fecha de devolución no es válida».
- Solo se entrega un equipo reservado (409 «El equipo no está reservado») y solo se devuelve uno prestado (409 «El equipo no está prestado»).
- La entrega conserva la persona y la fecha de devolución de la solicitud.
- Un préstamo vencido es uno prestado con fecha de devolución anterior a hoy en Madrid; la lista va del más antiguo al más reciente.

## Persistencia

- `prestamosActivos`: un documento por equipo con préstamo activo, con el id del equipo como id.
- `historial`: una entrada por préstamo, con el id del equipo.
- Solicitar, entregar, prestar y devolver escriben el préstamo activo y su entrada de historial en una misma transacción.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`. Para saber si un equipo existe (404 «No existe el equipo») y para leer su nombre en la lista de equipos y en la de vencidos.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo con un documento cuyo id es el del equipo.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): la API sigue la fijada por el cliente; la lista de equipos es de este contexto.
