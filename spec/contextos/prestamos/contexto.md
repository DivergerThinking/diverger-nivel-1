# Contexto «Préstamos»

## Propósito

Guarda quién tiene cada equipo, hasta cuándo y quién lo ha tenido antes. Garantiza que un equipo no se reserve ni se preste dos veces a la vez, y da la lista de equipos con su estado, los préstamos vencidos y el historial.

## Modelo

- **Situación** (agregado, una por equipo): el préstamo activo, si lo hay, y el número del último préstamo. De ella sale el estado del equipo: disponible sin préstamo activo, o el estado del préstamo activo. Un equipo sin situación guardada está disponible.
- **Préstamo** (entidad): `persona`, `devolucion`, estado del préstamo (`reservado`, `prestado` o `devuelto`) y su número dentro del equipo, que empieza en 1.
- **Fecha de devolución** (objeto de valor): texto `AAAA-MM-DD` de un día que existe. Se guarda y se devuelve igual.
- **Hoy** (objeto de valor): el día actual en la zona horaria `Europe/Madrid`. Sale de un reloj que el código recibe, para que los tests lo fijen.

Cambios de estado de un equipo:

| Operación | De | A | Préstamo |
|---|---|---|---|
| Solicitud | disponible | reservado | nuevo, en estado `reservado` |
| Préstamo en el mostrador | disponible | prestado | nuevo, en estado `prestado` |
| Entrega | reservado | prestado | el mismo, que pasa a `prestado` |
| Devolución | prestado | disponible | el mismo, que pasa a `devuelto` |

## Invariantes

- Un equipo tiene como mucho un préstamo activo. Con dos peticiones a la vez para el mismo equipo disponible, sean solicitudes o préstamos en el mostrador, una recibe 201 y la otra, 409 «El equipo no está disponible» (concurrencia, [ADR 0002](../../../docs/adr/0002-una-situacion-por-equipo-en-una-transaccion.md)).
- Solo se entrega un equipo reservado; si no, 409 «El equipo no está reservado». Con dos entregas a la vez, solo una sale bien (concurrencia, [ADR 0002](../../../docs/adr/0002-una-situacion-por-equipo-en-una-transaccion.md)).
- Solo se devuelve un equipo prestado; si no, 409 «El equipo no está prestado». Con dos devoluciones a la vez, solo una sale bien (concurrencia, [ADR 0002](../../../docs/adr/0002-una-situacion-por-equipo-en-una-transaccion.md)).
- La entrega conserva la persona y la fecha de devolución de la solicitud.
- La persona de una solicitud es el correo de la sesión, nunca un dato de la petición.
- Una solicitud lleva una fecha de devolución que existe y no es anterior a hoy. Se comprueba en este orden: «Falta la fecha de devolución», «La fecha de devolución no es válida» y «La fecha de devolución ya ha pasado», todos con 400. La de hoy vale.
- Un préstamo en el mostrador lleva persona y fecha de devolución; si falta alguna, 400 «Faltan la persona o la fecha de devolución». La fecha tiene que existir («La fecha de devolución no es válida») y puede ser anterior a hoy.
- Cada operación comprueba, por este orden, el permiso (403), los datos (400), que el equipo existe (404 «No existe el equipo») y su estado (409).
- Entregar, prestar en el mostrador, devolver, ver los vencidos y ver el historial son solo para cuentas de IT; las demás reciben 403 «Solo IT puede hacer esto.» ([ADR 0004](../../../docs/adr/0004-el-permiso-de-it-lo-comprueba-equipos.md)).
- Un préstamo vencido está en estado `prestado` y su fecha de devolución es anterior a hoy. Una reserva no vence. La lista va de la fecha más antigua a la más reciente.
- El historial va del préstamo más reciente al más antiguo, por su número. Una solicitud y su entrega son un solo préstamo.
- Un equipo disponible no lleva `persona` ni `devolucion`; uno reservado o prestado lleva las dos.
- Todos los errores son `{"error": "<mensaje>"}`. Un cuerpo ausente o que no es un objeto JSON cuenta como datos que faltan. La entrega y la devolución no leen el cuerpo: funcionan igual sin él, con uno vacío o con cualquier otro, también si la petición dice que es JSON.

## Persistencia

Colecciones de Firestore, que solo escribe este contexto, a través de `lib/datos.ts`:

| Colección | Id del documento | Contenido |
|---|---|---|
| `prestamos_situaciones` | `id` del equipo | `equipoId`, `ultimoNumero`, `prestamoActivo` (`numero`, `persona`, `devolucion`, `estado`) o `null` |
| `prestamos_prestamos` | `<id del equipo>_<numero>` | `equipoId`, `numero`, `persona`, `devolucion`, `estado` |

- La solicitud, el préstamo en el mostrador, la entrega y la devolución son cada una una transacción: leen la situación, comprueban el estado y escriben la situación y el préstamo. Todo lo necesario para escribir el préstamo está en la situación, así que no hay más lecturas.
- La lista de equipos y los vencidos leen las situaciones. El historial lee los préstamos y se queda con los del equipo.
- Que el equipo existe se comprueba con `obtenerEquipo` antes de la transacción, porque los equipos no se borran.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`, `esDeIT`, `Device`. Para la lista de equipos y sus nombres, para saber si un equipo existe y para comprobar el permiso de IT.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
- [ADR 0002](../../../docs/adr/0002-una-situacion-por-equipo-en-una-transaccion.md): una situación por equipo, en una transacción.
- [ADR 0004](../../../docs/adr/0004-el-permiso-de-it-lo-comprueba-equipos.md): el permiso de IT lo comprueba `equipos`.
- [ADR 0005](../../../docs/adr/0005-la-lista-de-equipos-la-sirve-prestamos.md): este contexto sirve la lista de equipos.
