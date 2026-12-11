# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquiera con la sesión iniciada con su cuenta de Google de la empresa; sin sesión, la aplicación pide entrar con Google («Inicia sesión con Google.»).
- **Historias:** HU-ACC-01, HU-SOL-01, HU-SOL-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.crearSolicitud` (`POST /api/equipos/{id}/solicitud`)
- **Qué enseña:** la lista de equipos con su `nombre` y su `estado`; si está reservado o prestado, también la `persona` y la `devolucion`.
- **Qué hace la persona:** pide un equipo disponible indicando la fecha de devolución; si falla ve «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Gestión de préstamos

- **Id:** `prestamos-gestion`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-ACC-02, HU-IT-02, HU-IT-03, HU-IT-04
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`), `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`), `prestamos.registrarDevolucion` (`POST /api/equipos/{id}/devolucion`)
- **Qué enseña:** los equipos con su `estado`, `persona` y `devolucion`, con la acción que corresponde a cada estado.
- **Qué hace la persona:** entrega un equipo reservado, presta uno disponible indicando la persona y la fecha de devolución, o apunta la devolución de uno prestado; si falla ve «El equipo no está reservado», «El equipo no está disponible», «El equipo no está prestado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida» o «No existe el equipo».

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
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.listarHistorial` (`GET /api/equipos/{id}/historial`)
- **Qué enseña:** para el equipo elegido, sus préstamos del más reciente al más antiguo, con `persona`, `devolucion` y `estado` (reservado, prestado o devuelto).
- **Qué hace la persona:** elige un equipo de la lista y consulta su historial; si falla ve «No existe el equipo».
