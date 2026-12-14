# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona que haya iniciado sesión.
- **Historias:** HU-ACC-01, HU-EQU-02, HU-PRE-01
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-ACC-01, HU-EQU-02, HU-PRE-01; `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`): HU-PRE-01
- **Qué enseña:** la lista de equipos con su `nombre` y su `estado` y, si están reservados o prestados, la `persona` y la `devolucion`. Sin sesión, la invitación a entrar con Google.
- **Qué hace la persona:** entra con su cuenta de Google y, en un equipo disponible, lo pide indicando la `devolucion`. Si falla ve el mensaje del contrato: «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Gestión de préstamos

- **Id:** `prestamos-gestion`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-02, HU-PRE-03, HU-PRE-04
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`): HU-PRE-02, HU-PRE-03, HU-PRE-04; `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`): HU-PRE-02; `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`): HU-PRE-03; `prestamos.registrarDevolucion` (`POST /api/equipos/{id}/devolucion`): HU-PRE-04; `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-PRE-04
- **Qué enseña:** los equipos con su `nombre`, `estado`, `persona` y `devolucion`, con la acción que corresponde a cada estado.
- **Qué hace la persona:** entrega un equipo reservado; presta uno disponible indicando la `persona` y la `devolucion`; apunta la devolución de uno prestado. Si falla ve el mensaje del contrato: «El equipo no está reservado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «El equipo no está disponible», «El equipo no está prestado» o «No existe el equipo».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-05
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con el `nombre` del equipo, la `persona` y la `devolucion`.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-EQU-03
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`); `prestamos.listarHistorial` (`GET /api/equipos/{id}/historial`); `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los equipos para elegir uno y, del elegido, sus préstamos del más reciente al más antiguo con `persona`, `devolucion` y `estado`.
- **Qué hace la persona:** elige un equipo y consulta su historial. Si el equipo no existe ve «No existe el equipo».
