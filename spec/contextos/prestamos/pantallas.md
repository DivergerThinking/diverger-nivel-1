# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-INV-02, HU-PRE-01
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-ACC-01, HU-INV-02, HU-PRE-01; `prestamos.pedirEquipo` (`POST /api/equipos/{id}/solicitud`): HU-PRE-01
- **Qué enseña:** la lista de equipos con `nombre` y `estado` y, si están reservados o prestados, `persona` y `devolucion`.
- **Qué hace la persona:** en un equipo disponible, escribe la fecha de devolución y lo pide. Si falla, ve el mensaje de `error`: «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Mostrador de IT

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-02, HU-PRE-03, HU-PRE-04, HU-ACC-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`): HU-PRE-02; `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`): HU-PRE-03; `prestamos.registrarDevolucion` (`POST /api/equipos/{id}/devolucion`): HU-PRE-04; `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02
- **Qué enseña:** los equipos con `nombre`, `estado`, `persona` y `devolucion`.
- **Qué hace la persona:** entrega un equipo reservado; presta uno disponible escribiendo `persona` y `devolucion`; apunta la devolución de uno prestado. Si falla, ve el mensaje de `error`, como «El equipo no está reservado», «El equipo no está disponible», «El equipo no está prestado» o «Faltan la persona o la fecha de devolución».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con `nombre`, `persona` y `devolucion`.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`); `prestamos.verHistorial` (`GET /api/equipos/{id}/historial`); `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** tras elegir un equipo, sus préstamos del más reciente al más antiguo, con `persona`, `devolucion` y `estado`.
- **Qué hace la persona:** elige un equipo de la lista. Si no existe, ve «No existe el equipo».
