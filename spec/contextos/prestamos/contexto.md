# Contexto «Préstamos»

## Propósito

Lleva la vida de cada préstamo: la solicitud de un empleado, la entrega, el préstamo en el mostrador y la devolución. Da a todos el estado de los equipos y a IT los préstamos vencidos y el historial de cada equipo.

## Modelo

- **Préstamo activo** (agregado): uno como mucho por **equipo**, con su **estado** (`reservado` o `prestado`), su **persona** y su **fecha de devolución**.
- **Historial**: una entrada por préstamo, con persona, fecha de devolución, estado (`reservado`, `prestado` o `devuelto`) y el momento en que se registró.
- Un equipo sin préstamo activo está `disponible`.

## Invariantes

- Un equipo nunca está reservado o prestado dos veces a la vez; si dos solicitudes o préstamos en el mostrador llegan a la vez, uno sale bien y el otro recibe 409 «El equipo no está disponible». (concurrencia, [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md))
- Solo se pide o se presta un equipo disponible; si no, 409 «El equipo no está disponible».
- Solo se entrega un equipo reservado (si no, 409 «El equipo no está reservado») y solo se devuelve uno prestado (si no, 409 «El equipo no está prestado»).
- La fecha de devolución es una fecha real en formato `AAAA-MM-DD` y se devuelve igual. «Hoy» es el día en Madrid.
- Quien pide un equipo no puede poner una fecha anterior a hoy (400 «La fecha de devolución ya ha pasado»); IT sí, al prestar en el mostrador.
- La persona de una solicitud es el correo del token.
- Un préstamo vencido es un equipo prestado con fecha de devolución anterior a hoy; los vencidos se listan del más antiguo al más reciente.
- El historial de un equipo se lista del más reciente al más antiguo.
- Entregar, prestar en el mostrador, devolver, ver vencidos y ver el historial son solo de IT; cualquier otra cuenta recibe 403 «Solo IT puede hacer esto.».
- Toda operación necesita una sesión válida; sin ella responde 401 «Inicia sesión con Google.».
- Un equipo que no existe responde 404 «No existe el equipo».

## Persistencia

- Colección `prestamosActivos`: un documento por equipo con préstamo activo, cuyo id es el id del equipo, con `estado`, `persona`, `devolucion` y el id de su entrada del historial.
- Colección `historialPrestamos`: una entrada por préstamo, con `equipoId`, `persona`, `devolucion`, `estado` y `registradoEn`.
- Solicitar, prestar, entregar y devolver escriben el préstamo activo y su entrada del historial en una sola transacción de Firestore, solo sobre estas colecciones.

## Dependencias

- `equipos`: para saber si un equipo existe y para leer el id y el nombre de cada equipo, a través de su `index.ts`.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente.
- [ADR 0002](../../../docs/adr/0002-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo, con su id como clave.
- [ADR 0003](../../../docs/adr/0003-el-listado-de-equipos-en-prestamos.md): el listado de equipos lo sirve este contexto.
