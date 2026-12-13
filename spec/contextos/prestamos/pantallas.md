# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-INV-02, HU-PRE-01, HU-PRE-05
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-ACC-01, HU-INV-02, HU-PRE-01; `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`): HU-PRE-01, HU-PRE-05
- **Qué enseña:** la lista de equipos con su `nombre` y su `estado` y, si está reservado o prestado, la `persona` y la `devolucion`.
- **Qué hace la persona:** en un equipo disponible, escribe la fecha de devolución y lo pide; si falla ve «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Mostrador de IT

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-02, HU-PRE-03, HU-PRE-04
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.listarEquipos` (`GET /api/equipos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`): HU-PRE-02; `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`): HU-PRE-03; `prestamos.devolverEquipo` (`POST /api/equipos/{id}/devolucion`): HU-PRE-04
- **Qué enseña:** la lista de equipos con su `nombre`, su `estado`, la `persona` y la `devolucion`.
- **Qué hace la persona:** entrega un equipo reservado, presta un equipo disponible escribiendo la persona y la fecha de devolución, o apunta la devolución de uno prestado; si falla ve «El equipo no está reservado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «El equipo no está disponible», «El equipo no está prestado» o «No existe el equipo».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con el `nombre` del equipo, la `persona` y la `devolucion`.
- **Qué hace la persona:** nada; solo los consulta.

## Historial del equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`); `prestamos.listarEquipos` (`GET /api/equipos`); `prestamos.obtenerHistorial` (`GET /api/equipos/{id}/historial`)
- **Qué enseña:** tras elegir un equipo, sus préstamos del más reciente al más antiguo, con la `persona`, la `devolucion` y el `estado`.
- **Qué hace la persona:** elige un equipo de la lista y consulta su historial; si falla ve «No existe el equipo».
