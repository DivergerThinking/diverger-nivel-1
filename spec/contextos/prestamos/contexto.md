# Contexto «Préstamos»

## Propósito

Registra lo que les pasa a los equipos: la solicitud de un empleado, la entrega, el préstamo en el mostrador y la devolución, y responde qué equipos están libres, cuáles han vencido y el historial de cada uno. También aplica el acceso: sesión de Google obligatoria y operaciones reservadas a las cuentas de IT.

## Modelo

- **Situación del equipo** (agregado, uno por equipo): **Estado** (`disponible`, `reservado` o `prestado`) y, cuando está reservado o prestado, **Persona** y **Devolución**.
- **Historial**: entradas de **Préstamo** de un equipo con persona, devolución y estado `reservado`, `prestado` o `devuelto`.
- **Cuenta de IT**: correo incluido en `CORREOS_IT`, comparado sin distinguir mayúsculas.
- **Devolución**: texto `AAAA-MM-DD` que tiene que ser una fecha real; «hoy» es el día en Madrid.

## Invariantes

- Todas las rutas exigen un token de identidad de Google válido, con el correo verificado y emitido para el cliente OAuth de la aplicación; sin él, 401 «Inicia sesión con Google.». La persona de cada operación es el correo del token.
- Las operaciones «Solo IT» responden 403 «Solo IT puede hacer esto.» a una cuenta que no está en `CORREOS_IT`; la lista se lee de la configuración del despliegue.
- Un equipo no está reservado o prestado dos veces a la vez: de dos solicitudes o préstamos simultáneos sobre el mismo equipo disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0001](../../../docs/adr/0001-un-equipo-nunca-se-reserva-ni-se-presta-dos-veces.md)).
- Una solicitud exige devolución: si falta, 400 «Falta la fecha de devolución»; si no es una fecha real, 400 «La fecha de devolución no es válida»; si es anterior a hoy, 400 «La fecha de devolución ya ha pasado».
- El préstamo en el mostrador exige persona y devolución (400 «Faltan la persona o la fecha de devolución»), que sea una fecha real (400 «La fecha de devolución no es válida») y admite una fecha anterior a hoy.
- Solo se entrega un equipo reservado (409 «El equipo no está reservado») y conserva la persona y la devolución de la solicitud.
- Solo se devuelve un equipo prestado (409 «El equipo no está prestado»); al devolverlo queda disponible, sin persona ni devolución.
- Una operación sobre un equipo que no existe responde 404 «No existe el equipo».
- Los vencidos son los equipos prestados con devolución anterior a hoy, del más antiguo al más reciente; el historial va del más reciente al más antiguo.

## Persistencia

- Colección `situaciones`, escrita solo por este contexto: un documento por equipo (id = id del equipo) con `estado`, `persona` y `devolucion`. Un equipo sin documento está disponible.
- Colección `historial`, escrita solo por este contexto: una entrada por préstamo con `idEquipo`, `persona`, `devolucion`, `estado` y la fecha de creación.
- Solicitud, préstamo, entrega y devolución leen y escriben la situación y su entrada del historial en una sola transacción, a través del puerto de persistencia.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`, `Equipo`. Para saber si un equipo existe y leer su nombre al listar los equipos, los vencidos y el historial.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-equipo-nunca-se-reserva-ni-se-presta-dos-veces.md): transacción de Firestore sobre la situación de cada equipo.
- [ADR 0002](../../../docs/adr/0002-api-fijada-por-el-cliente.md): las rutas y los errores son los del cliente.
