# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada; las acciones de IT solo aparecen si `prestamos.listarVencidos` responde.
- **Historias:** HU-ACC-01, HU-INV-02, HU-SOL-01, HU-PRE-01, HU-PRE-03
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.crearSolicitud` (`POST /api/equipos/{id}/solicitud`), `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`), `prestamos.devolverEquipo` (`POST /api/equipos/{id}/devolucion`), `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** la lista de equipos con su nombre y estado y, si está reservado o prestado, la persona y la fecha de devolución. Sin sesión, el botón de inicio de sesión con Google.
- **Qué hace la persona:** un empleado pide un equipo disponible eligiendo la fecha de devolución; si falla, ve «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado» o «El equipo no está disponible». IT entrega un equipo reservado («El equipo no está reservado») o apunta la devolución de uno prestado («El equipo no está prestado»).

## Préstamo en el mostrador

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`), `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los equipos disponibles y un formulario con el correo de la persona y la fecha de devolución.
- **Qué hace la persona:** presta un equipo; si falla, ve «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida» o «El equipo no está disponible».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los préstamos vencidos, del más antiguo al más reciente, con el nombre del equipo, la persona y la fecha de devolución.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarHistorial`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.listarHistorial` (`GET /api/equipos/{id}/historial`)
- **Qué enseña:** para el equipo elegido, sus préstamos del más reciente al más antiguo, con persona, fecha de devolución y estado.
- **Qué hace la persona:** elige un equipo; si no existe, ve «No existe el equipo».
