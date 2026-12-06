# Contexto «Préstamos»

## Propósito

Registra lo que les pasa a los equipos con el tiempo: solicitudes, entregas, préstamos en el mostrador y devoluciones. Da la lista de equipos con su estado, los préstamos vencidos y el historial de cada equipo.

## Modelo

- **Estado del equipo** (agregado, uno por **Equipo**): `disponible`, `reservado` o `prestado`; con `reservado` o `prestado` lleva la **Persona** y la **Fecha de devolución**.
- **Historial** (entidades por equipo): cada **Reserva** o **Préstamo** con su persona, fecha de devolución y estado `reservado`, `prestado` o `devuelto`.
- **Fecha de devolución** (valor): texto `AAAA-MM-DD` que es una fecha real; «hoy» es el día en Madrid.

## Invariantes

- Un equipo no está reservado o prestado dos veces a la vez: de dos solicitudes o préstamos en el mostrador simultáneos sobre un equipo disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0001](../../../docs/adr/0001-un-prestamo-o-reserva-activa-por-equipo.md)).
- Solo se entrega un equipo reservado (409 «El equipo no está reservado») y solo se devuelve uno prestado (409 «El equipo no está prestado») (concurrencia, [ADR 0001](../../../docs/adr/0001-un-prestamo-o-reserva-activa-por-equipo.md)).
- La entrega conserva la persona y la fecha de devolución de la solicitud; la devolución deja el equipo disponible sin persona ni fecha.
- Quien pide un equipo no puede dar una fecha anterior a hoy (400 «La fecha de devolución ya ha pasado»); IT sí, en el mostrador.
- Una fecha que no existe se rechaza con 400 «La fecha de devolución no es válida».
- Un préstamo está vencido cuando su fecha de devolución es anterior a hoy en Madrid; las reservas nunca están vencidas.
- Solo una **Cuenta de IT** entrega, presta en el mostrador, apunta devoluciones y consulta vencidos e historial (403 «Solo IT puede hacer esto.»).
- Toda operación exige sesión con Google (401 «Inicia sesión con Google.»).

## Persistencia

- `estadosEquipo`: un documento por equipo, con su id, con el estado actual, la persona y la fecha de devolución.
- `historialPrestamos`: un documento por reserva o préstamo, con el id del equipo, la persona, la fecha de devolución, el estado y la fecha en que se creó.
- Cada cambio de estado escribe `estadosEquipo` y `historialPrestamos` en una misma transacción de este contexto.

## Dependencias

- `equipos`: comprueba que el equipo existe (404 «No existe el equipo») y obtiene su nombre, a través de su `index.ts`.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-prestamo-o-reserva-activa-por-equipo.md): transacción de Firestore sobre el estado del equipo.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
