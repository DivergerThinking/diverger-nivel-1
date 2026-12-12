# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-ACC-03, HU-PRE-01, HU-PRE-05
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-ACC-01, HU-ACC-03, HU-PRE-01; `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`): HU-PRE-01, HU-PRE-05
- **Qué enseña:** la lista de equipos con su `nombre` y su `estado` y, si están reservados o prestados, la `persona` y la `devolucion`. Sin sesión, el botón para iniciar sesión con Google y el mensaje «Inicia sesión con Google.».
- **Qué hace la persona:** inicia sesión con Google y, en un equipo disponible, lo pide indicando la fecha de devolución. Si falla, ve el mensaje del contrato: «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Gestión de préstamos

- **Id:** `prestamos-gestion`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-02, HU-PRE-03, HU-PRE-04, HU-ACC-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`): HU-PRE-02; `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`): HU-PRE-03; `prestamos.registrarDevolucion` (`POST /api/equipos/{id}/devolucion`): HU-PRE-04; `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02
- **Qué enseña:** los equipos con su `nombre`, su `estado`, la `persona` y la `devolucion`, con la acción que corresponde a su estado.
- **Qué hace la persona:** entrega un equipo reservado, presta uno disponible en el mostrador indicando la `persona` y la `devolucion`, o apunta la devolución de uno prestado. Si falla, ve el mensaje del contrato: «El equipo no está reservado», «El equipo no está disponible», «El equipo no está prestado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «No existe el equipo» o «Solo IT puede hacer esto.».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con el `nombre` del equipo, la `persona` y la `devolucion`.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`); `prestamos.verHistorial` (`GET /api/equipos/{id}/historial`); `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** la lista de equipos para elegir uno y su historial, del más reciente al más antiguo, con la `persona`, la `devolucion` y el `estado` de cada préstamo.
- **Qué hace la persona:** elige un equipo y consulta su historial. Si falla, ve «No existe el equipo» o «Solo IT puede hacer esto.».
