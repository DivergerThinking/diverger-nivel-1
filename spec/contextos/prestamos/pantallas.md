# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-INV-02, HU-PRE-01
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-ACC-01, HU-INV-02, HU-PRE-01; `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`): HU-PRE-01
- **Qué enseña:** la lista de equipos con su `nombre` y su `estado` y, si está reservado o prestado, la `persona` y la `devolucion`.
- **Qué hace la persona:** en un equipo disponible, escribe la fecha de devolución y lo pide; si falla, ve el mensaje de la API («Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «El equipo no está disponible»).

## Mostrador de IT

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-02, HU-PRE-03, HU-PRE-04
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`): HU-PRE-02; `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`): HU-PRE-03; `prestamos.registrarDevolucion` (`POST /api/equipos/{id}/devolucion`): HU-PRE-04; `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-PRE-02, HU-PRE-03, HU-PRE-04
- **Qué enseña:** los equipos con su `estado`, `persona` y `devolucion`, y en cada uno la acción que le toca.
- **Qué hace la persona:** entrega un equipo reservado; presta un equipo disponible escribiendo la persona y la fecha de devolución; apunta la devolución de un equipo prestado. Si falla, ve el mensaje de la API («El equipo no está reservado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «El equipo no está disponible», «El equipo no está prestado», «No existe el equipo»).

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-ACC-02, HU-CON-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02, HU-CON-01
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con el `nombre` del equipo, la `persona` y la `devolucion`.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-CON-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`); `prestamos.obtenerHistorial` (`GET /api/equipos/{id}/historial`); `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** la lista de equipos para elegir uno y, del elegido, sus préstamos del más reciente al más antiguo con `persona`, `devolucion` y `estado`.
- **Qué hace la persona:** elige un equipo y consulta su historial; si falla, ve «No existe el equipo».
