# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-INV-02, HU-PRE-01, HU-PRE-06, HU-PRE-05
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-ACC-01, HU-INV-02, HU-PRE-05; `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`): HU-PRE-01, HU-PRE-06, HU-PRE-05
- **Qué enseña:** la lista de equipos con su `nombre` y `estado` y, si están reservados o prestados, la `persona` y la fecha de `devolucion`.
- **Qué hace la persona:** en un equipo disponible, escribe la fecha de `devolucion` y lo pide; el equipo queda reservado a su nombre. Si falla, ve el mensaje de `error` de la API: «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Mostrador de IT

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-02, HU-PRE-03, HU-PRE-04, HU-ACC-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`): HU-PRE-02; `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`): HU-PRE-03; `prestamos.registrarDevolucion` (`POST /api/equipos/{id}/devolucion`): HU-PRE-04; `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02
- **Qué enseña:** la lista de equipos con su `nombre`, `estado`, `persona` y `devolucion`.
- **Qué hace la persona:** entrega un equipo reservado; presta un equipo disponible escribiendo la `persona` y la fecha de `devolucion`; apunta la devolución de un equipo prestado. Si falla, ve el mensaje de `error` de la API: «El equipo no está reservado», «El equipo no está disponible», «El equipo no está prestado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «No existe el equipo» o «Solo IT puede hacer esto.».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-CON-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con el `nombre` del equipo, la `persona` y la fecha de `devolucion`.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-CON-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`); `prestamos.obtenerHistorial` (`GET /api/equipos/{id}/historial`); `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** la lista de equipos para elegir uno y, del elegido, sus préstamos del más reciente al más antiguo, con la `persona`, la fecha de `devolucion` y el `estado` (reservado, prestado o devuelto).
- **Qué hace la persona:** elige un equipo y consulta su historial. Si falla, ve el mensaje de `error` de la API: «No existe el equipo» o «Solo IT puede hacer esto.».
