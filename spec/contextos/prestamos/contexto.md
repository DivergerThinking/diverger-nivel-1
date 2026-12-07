# Contexto «Préstamos»

## Propósito

Registra lo que pasa con cada equipo: solicitudes, entregas, préstamos en el mostrador y devoluciones. Da el **estado del equipo**, los **préstamos vencidos** y el historial de cada equipo.

## Modelo

- **Préstamo activo** (agregado, uno por equipo como mucho): `persona`, `devolucion` y estado `reservado` o `prestado`.
- **Préstamo** (historial): `persona`, `devolucion` y estado `reservado`, `prestado` o `devuelto`, con su momento de creación.
- **Estado del equipo**: `disponible` sin préstamo activo; si no, el del préstamo activo.

## Invariantes

- Un equipo tiene como mucho un préstamo activo: de dos solicitudes o préstamos en el mostrador simultáneos para el mismo equipo disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md)).
- La **fecha de devolución** es una fecha real en formato `AAAA-MM-DD`; en una solicitud no puede ser anterior a **hoy**, en Madrid. En el mostrador sí puede serlo.
- Solo se entrega un equipo reservado y solo se apunta la devolución de un equipo prestado.
- La entrega conserva la persona y la fecha de devolución de la solicitud.
- Un préstamo está vencido cuando el equipo está prestado y su fecha de devolución es anterior a hoy.
- Entrega, préstamo en el mostrador, devolución, vencidos e historial solo los hace una **cuenta de IT**; con cualquier otra cuenta, 403.
- Toda operación exige un token de identidad de Google válido, con el correo verificado y emitido para el cliente OAuth de la aplicación; sin él, 401.

## Persistencia

- `prestamosActivos`: un documento por equipo con préstamo activo, con el id del equipo.
- `historialPrestamos`: un documento por préstamo, con el id del equipo.

Las solicitudes, entregas, préstamos y devoluciones escriben las dos colecciones en una transacción del puerto de persistencia. Solo este contexto escribe en ellas.

## Dependencias

- `equipos`: comprueba que el equipo existe (404 «No existe el equipo») y lee la lista y el nombre de los equipos, a través de su `index.ts`.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): la API fijada por el cliente.
