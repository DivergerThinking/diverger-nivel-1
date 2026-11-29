# Contexto «Préstamos»

## Propósito

Registra lo que les pasa a los equipos con el tiempo: la solicitud que reserva un equipo, la entrega, el préstamo en el mostrador y la devolución. A partir de ello dice el estado de cada equipo, qué préstamos han vencido y el historial de cada equipo. Garantiza que un equipo no está reservado o prestado dos veces a la vez.

## Modelo

- **Ocupación** (agregado, una por equipo como mucho): el equipo, la persona, la fecha de devolución, si está `reservado` o `prestado` y el préstamo del historial al que corresponde. Un equipo sin ocupación está `disponible`.
- **Préstamo** (entidad del historial): el equipo, la persona, la fecha de devolución, el estado (`reservado`, `prestado` o `devuelto`) y el momento en que se creó.
- **Estado del equipo** (objeto de valor): `disponible`, `reservado` o `prestado`.
- **Fecha de devolución** (objeto de valor): texto `AAAA-MM-DD` de una fecha que existe.
- **Persona**: el correo de quien tiene el equipo. En una solicitud es el correo del token; en un préstamo en el mostrador, el que escribe la cuenta de IT.
- **Hoy**: el día en curso en Madrid, que sale de un reloj que el código recibe.
- **Préstamo vencido**: un equipo prestado cuya fecha de devolución es anterior a hoy.
- **Historial**: los préstamos de un equipo, del más reciente al más antiguo.

Operaciones: la **solicitud** crea una ocupación `reservado` y su préstamo; la **entrega** pasa los dos a `prestado`; el **préstamo en el mostrador** crea una ocupación `prestado` y su préstamo; la **devolución** borra la ocupación y deja el préstamo en `devuelto`.

## Invariantes

- Un equipo tiene como mucho una ocupación: una solicitud o un préstamo en el mostrador sobre un equipo reservado o prestado responde 409 «El equipo no está disponible», y de dos peticiones a la vez sobre el mismo equipo disponible una sale bien y la otra recibe ese 409 (concurrencia, [ADR 0002](../../../docs/adr/0002-un-equipo-no-se-ocupa-dos-veces.md)).
- La ocupación de un equipo y su préstamo del historial cambian juntos: en la entrega y en la devolución no queda uno sin el otro (concurrencia, [ADR 0002](../../../docs/adr/0002-un-equipo-no-se-ocupa-dos-veces.md)).
- Solo se entrega un equipo reservado: si no, 409 «El equipo no está reservado». La entrega conserva la persona y la fecha de devolución de la solicitud.
- Solo se apunta la devolución de un equipo prestado: si no, 409 «El equipo no está prestado».
- Una operación sobre un equipo que no existe responde 404 «No existe el equipo».
- La fecha de devolución de una solicitud es obligatoria (400 «Falta la fecha de devolución»), tiene el formato `AAAA-MM-DD` y existe (400 «La fecha de devolución no es válida») y no es anterior a hoy (400 «La fecha de devolución ya ha pasado»). La de hoy vale.
- Un préstamo en el mostrador lleva la persona y la fecha de devolución (400 «Faltan la persona o la fecha de devolución»); la fecha tiene el formato `AAAA-MM-DD` y existe (400 «La fecha de devolución no es válida») y puede ser anterior a hoy: entonces el préstamo ya está vencido.
- Un equipo reservado nunca está entre los vencidos. Los vencidos van del más antiguo al más reciente por su fecha de devolución.
- La entrega, el préstamo en el mostrador, la devolución, los vencidos y el historial son solo para una cuenta de IT: cualquier otra recibe 403 «Solo IT puede hacer esto.» y nada cambia. Una cuenta de IT puede hacer también lo de un empleado.
- La persona de una solicitud es siempre el correo del token, nunca un dato de la petición.

## Persistencia

A través del puerto de persistencia (`lib/datos.ts`), en colecciones que solo escribe este contexto:

- `prestamos_ocupaciones`: un documento por equipo ocupado, cuyo id es el id del equipo.
- `prestamos_prestamos`: un documento por préstamo del historial.

La solicitud, el préstamo en el mostrador, la entrega y la devolución leen la ocupación del equipo y escriben la ocupación y el préstamo en una transacción, con las lecturas antes de las escrituras. La transacción no toca colecciones de otro contexto.

## Dependencias

- `equipos`: la lista de equipos con su id y su nombre, la consulta de un equipo por su id para responder 404, y la comprobación de si una cuenta es de IT. Siempre por su `index.ts`.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
- [ADR 0002](../../../docs/adr/0002-un-equipo-no-se-ocupa-dos-veces.md): cómo se garantiza que un equipo tiene como mucho una ocupación.
- [ADR 0004](../../../docs/adr/0004-la-lista-de-equipos-en-prestamos.md): la lista de equipos con su estado la sirve este contexto.
