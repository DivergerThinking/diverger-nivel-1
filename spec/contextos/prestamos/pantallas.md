# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-SOL-01, HU-SOL-02, HU-SOL-03, HU-SOL-04, HU-SOL-05
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-ACC-01, HU-SOL-01, HU-SOL-02, HU-SOL-03, HU-SOL-04, HU-SOL-05; `prestamos.pedirEquipo` (`POST /api/equipos/{id}/solicitud`): HU-SOL-02; `prestamos.anularReserva` (`POST /api/equipos/{id}/anulacion`): HU-SOL-03
- **Qué enseña:** la lista de equipos, primero los disponibles y después los demás, cada grupo por nombre, con su `nombre` y su `estado`; si está reservado o prestado, también su `persona` y su `devolucion`. El orden lo pone la pantalla. Encima de la lista completa, «Mis equipos»: los equipos reservados o prestados cuya `persona` es el correo de la sesión, sin distinguir mayúsculas, con su `nombre`, su `estado` y su `devolucion`, de la devolución más próxima a la más lejana y, con la misma fecha, por nombre; si no hay ninguno, «No tienes ningún equipo reservado ni prestado.». Esos equipos siguen también en la lista completa. «Mis equipos» la prepara la pantalla, no la API, se actualiza al pedir un equipo o anular una reserva sin volver a cargar y no cambia con la búsqueda por nombre.
- **Qué hace la persona:** escribe una parte del nombre en «Buscar por nombre» y la lista se queda solo con los equipos que la contienen, en el mismo orden y sin distinguir mayúsculas; si no hay ninguno, ve «Ningún equipo coincide con la búsqueda.», y si todavía no hay equipos dados de alta, «Todavía no hay equipos.». Al borrar lo escrito vuelve a ver todos, y la búsqueda se mantiene después de pedir un equipo o anular una reserva. Filtra la pantalla, no la API. En un equipo disponible, escribe la fecha de devolución y lo pide; si falla, ve el mensaje de la API («Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «El equipo no está disponible» o «No existe el equipo»). También elige una de sus reservas y la anula: solo se le ofrecen los equipos reservados cuya `persona` es el correo de su sesión, sin distinguir mayúsculas, y al anularla ve el equipo `disponible` en la lista; si falla, ve el mensaje de la API («Solo puede anular la reserva quien la hizo», «El equipo no está reservado» o «No existe el equipo»).

## Mostrador de IT

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-ACC-02, HU-PRE-02, HU-PRE-03, HU-PRE-04
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02; `prestamos.listarEquipos` (`GET /api/equipos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`): HU-PRE-02; `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`): HU-PRE-03; `prestamos.devolverEquipo` (`POST /api/equipos/{id}/devolucion`): HU-PRE-04
- **Qué enseña:** los equipos con su `nombre`, `estado`, `persona` y `devolucion`.
- **Qué hace la persona:** entrega un equipo reservado; presta uno disponible escribiendo la `persona` y la `devolucion`; apunta la devolución de uno prestado. Si falla, ve el mensaje de la API («El equipo no está reservado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «El equipo no está disponible», «El equipo no está prestado» o «No existe el equipo»).

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-CON-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con el `nombre` del equipo, la `persona`, la `devolucion` y los días de retraso, que calcula la pantalla.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-CON-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`); `prestamos.listarEquipos` (`GET /api/equipos`); `prestamos.obtenerHistorial` (`GET /api/equipos/{id}/historial`)
- **Qué enseña:** la lista de equipos para elegir uno y, del elegido, sus préstamos del más reciente al más antiguo, con `persona`, `devolucion` y `estado`.
- **Qué hace la persona:** elige un equipo; si no existe, ve «No existe el equipo».
