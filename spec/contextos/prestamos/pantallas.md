# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquiera con sesión iniciada.
- **Historias:** HU-SOL-01, HU-SOL-02, HU-SOL-03
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`)
- **Qué enseña:** la lista de equipos con `nombre` y `estado` y, si está reservado o prestado, `persona` y `devolucion`.
- **Qué hace la persona:** en un equipo disponible, indica la fecha de devolución y lo pide; ve el equipo reservado a su nombre. Si falla, ve «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «No existe el equipo» o «El equipo no está disponible».

## Mostrador de IT

- **Id:** `prestamos-mostrador`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-GES-02, HU-GES-03, HU-GES-04
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`), `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`), `prestamos.devolverEquipo` (`POST /api/equipos/{id}/devolucion`), `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** la lista de equipos con `nombre`, `estado`, `persona` y `devolucion`, con la acción que toca a cada estado.
- **Qué hace la persona:** entrega un equipo reservado; presta uno disponible indicando `persona` y `devolucion`; apunta la devolución de uno prestado. Si falla, ve «El equipo no está reservado», «El equipo no está disponible», «El equipo no está prestado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida» o «No existe el equipo».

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
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.obtenerHistorial` (`GET /api/equipos/{id}/historial`), `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** para el equipo elegido, sus préstamos del más reciente al más antiguo con `persona`, `devolucion` y `estado`.
- **Qué hace la persona:** elige un equipo y consulta su historial; si no existe, ve «No existe el equipo».
