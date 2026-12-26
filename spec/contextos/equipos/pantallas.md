# Pantallas del contexto «Equipos»

## Alta de equipos

- **Id:** `equipos-alta`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-PRE-01, HU-ACC-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02; `equipos.crearEquipo` (`POST /api/equipos`): HU-PRE-01, HU-ACC-02
- **Qué enseña:** el formulario con el `nombre` del equipo y, tras darlo de alta, su `id`, `nombre` y `estado`.
- **Qué hace la persona:** escribe el nombre y da de alta el equipo; si falla, ve el mensaje de la API («Falta el nombre del equipo» o «Ya hay un equipo con ese nombre»).
