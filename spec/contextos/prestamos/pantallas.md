# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada.
- **Historias:** HU-ACC-01, HU-INV-02, HU-PRE-01, HU-PRE-05
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.pedirEquipo` (`POST /api/equipos/{id}/solicitud`)
- **Qué enseña:** la lista de equipos con su nombre y su estado (`disponible`, `reservado` o `prestado`) y, si está reservado o prestado, la persona y la fecha de devolución.
- **Qué hace la persona:** en un equipo disponible, indica la fecha de devolución y lo pide; el equipo pasa a reservado a su nombre. Si falla, ve el mensaje del contrato: «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible». Sin sesión, «Inicia sesión con Google.».

## Mostrador de IT

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-ACC-02, HU-PRE-02, HU-PRE-03, HU-PRE-04
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`), `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`), `prestamos.devolverEquipo` (`POST /api/equipos/{id}/devolucion`)
- **Qué enseña:** los equipos con su estado, persona y fecha de devolución, con la acción que corresponde a cada uno.
- **Qué hace la persona:** entrega un equipo reservado; presta un equipo disponible indicando la persona y la fecha de devolución; apunta la devolución de un equipo prestado. Si falla, ve el mensaje del contrato: «El equipo no está reservado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «El equipo no está disponible», «El equipo no está prestado», «No existe el equipo» o «Solo IT puede hacer esto.».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los equipos prestados con la fecha de devolución anterior a hoy, del más antiguo al más reciente, con su nombre, la persona y la fecha de devolución.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-SEG-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.verHistorial` (`GET /api/equipos/{id}/historial`)
- **Qué enseña:** para el equipo elegido, sus préstamos del más reciente al más antiguo, cada uno con la persona, la fecha de devolución y el estado (`reservado`, `prestado` o `devuelto`).
- **Qué hace la persona:** elige un equipo de la lista para ver su historial; si falla, ve «No existe el equipo» o «Solo IT puede hacer esto.».
