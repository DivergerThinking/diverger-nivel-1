# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-EQU-02, HU-ACC-01, HU-PRE-01
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-EQU-02, HU-ACC-01, HU-PRE-01; `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`): HU-PRE-01
- **Qué enseña:** el correo con el que la persona ha entrado, que viene en su sesión, y una tabla con todos los equipos: `nombre`, `estado` y, si está reservado o prestado, `persona` y `devolucion`. Sin equipos, lo dice.
- **Qué hace la persona:** elige un equipo disponible (`id`), pone la fecha de devolución (`devolucion`) y lo pide; la tabla se actualiza y el equipo queda reservado a su nombre. Si falla, ve el mensaje de la API tal cual: «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Mostrador

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-02, HU-PRE-03, HU-PRE-04
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.listarEquipos` (`GET /api/equipos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`): HU-PRE-02; `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`): HU-PRE-03; `prestamos.devolverEquipo` (`POST /api/equipos/{id}/devolucion`): HU-PRE-04
- **Qué enseña:** una tabla con los equipos, con `nombre`, `estado`, `persona` y `devolucion`, y tres formularios: entregar, con los equipos reservados; prestar, con los disponibles; y apuntar la devolución, con los prestados.
- **Qué hace la persona:** entrega un equipo reservado (`id`), presta uno disponible (`id`) a una `persona` con su fecha de devolución (`devolucion`), que puede ser anterior a hoy, o apunta la devolución de uno prestado (`id`). Después de cada acción la tabla y los formularios se actualizan. Si falla, ve el mensaje de la API tal cual: «El equipo no está reservado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «El equipo no está disponible», «El equipo no está prestado», «No existe el equipo» o «Solo IT puede hacer esto.».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-SEG-01
- **Qué enseña:** una tabla con los préstamos vencidos, del más antiguo al más reciente, con `nombre`, `persona` y `devolucion`. Si no hay ninguno, lo dice.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-SEG-02; `prestamos.listarEquipos` (`GET /api/equipos`): HU-SEG-02; `prestamos.obtenerHistorial` (`GET /api/equipos/{id}/historial`): HU-SEG-02
- **Qué enseña:** una tabla con los préstamos del equipo elegido, del más reciente al más antiguo, con `persona`, `devolucion` y `estado`. Si no tiene ninguno, lo dice.
- **Qué hace la persona:** elige un equipo (`id`) para ver su historial. Si falla, ve el mensaje de la API tal cual: «No existe el equipo» o «Solo IT puede hacer esto.».
