# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-INV-02, HU-SOL-01, HU-SOL-04, HU-SOL-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`)
- **Qué enseña:** la lista de equipos con su nombre y estado y, si están reservados o prestados, la persona y la fecha de devolución. Sin sesión, el botón para iniciar sesión con Google.
- **Qué hace la persona:** inicia sesión con Google; en un equipo disponible, elige la fecha de devolución y lo pide. Si falla, ve «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Gestión de IT

- **Id:** `prestamos-gestion`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-ACC-02, HU-SOL-03, HU-MOS-01, HU-MOS-02, HU-SOL-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`), `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`), `prestamos.devolverEquipo` (`POST /api/equipos/{id}/devolucion`), `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los equipos con su estado, persona y fecha de devolución, con la acción que corresponde a cada estado.
- **Qué hace la persona:** entrega un equipo reservado; presta uno disponible indicando el correo de la persona y la fecha de devolución; apunta la devolución de uno prestado. Si falla, ve el mensaje de la API, como «El equipo no está reservado», «El equipo no está prestado», «El equipo no está disponible» o «Faltan la persona o la fecha de devolución».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con el nombre del equipo, la persona y la fecha de devolución.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.verHistorial` (`GET /api/equipos/{id}/historial`), `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** para el equipo elegido, sus préstamos del más reciente al más antiguo, con la persona, la fecha de devolución y el estado.
- **Qué hace la persona:** elige un equipo de la lista y consulta su historial; si no existe, ve «No existe el equipo».
