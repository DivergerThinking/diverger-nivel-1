# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-SOL-01, HU-SOL-02, HU-SOL-03, HU-SOL-04
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`)
- **Qué enseña:** la lista de equipos, cada uno con su `nombre` y su `estado` y, si está reservado o prestado, su `persona` y su `devolucion`. En los equipos disponibles, un formulario con la fecha de devolución.
- **Qué hace la persona:** pide un equipo disponible con la fecha de devolución, y la lista se actualiza con el equipo reservado a su nombre. Si falla, ve el mensaje del contrato: «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Mostrador de IT

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-ACC-02, HU-GES-02, HU-GES-03, HU-GES-04
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`), `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`), `prestamos.devolverEquipo` (`POST /api/equipos/{id}/devolucion`)
- **Qué enseña:** la lista de equipos con su `nombre`, `estado`, `persona` y `devolucion`, y la acción de cada uno según su estado: entregar en los reservados, prestar en los disponibles (con la persona y la fecha de devolución) y apuntar la devolución en los prestados.
- **Qué hace la persona:** entrega un equipo reservado, presta un equipo disponible a la persona que escribe o apunta la devolución de un equipo prestado; la lista se actualiza. Si falla, ve el mensaje del contrato: «El equipo no está reservado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «El equipo no está disponible», «El equipo no está prestado», «No existe el equipo» o «Solo IT puede hacer esto.».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, cada uno con el `nombre` del equipo, la `persona` y la `devolucion`.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.listarHistorial` (`GET /api/equipos/{id}/historial`)
- **Qué enseña:** un selector con los equipos por su `nombre` y, del equipo elegido, sus préstamos del más reciente al más antiguo, cada uno con la `persona`, la `devolucion` y el `estado`.
- **Qué hace la persona:** elige un equipo y consulta su historial. Si falla, ve el mensaje del contrato: «No existe el equipo» o «Solo IT puede hacer esto.».
