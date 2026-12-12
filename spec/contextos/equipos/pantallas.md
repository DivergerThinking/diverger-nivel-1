# Pantallas del contexto «Equipos»

## Alta de equipos

- **Id:** `equipos-alta`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-INV-01, HU-ACC-02
- **Operaciones:** `equipos.crearEquipo` (`POST /api/equipos`): HU-INV-01, HU-ACC-02; `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02
- **Qué enseña:** un campo `nombre` y, tras dar de alta, el equipo creado con su `id`, `nombre` y `estado`.
- **Qué hace la persona:** escribe el nombre y da de alta el equipo. Si falla, ve el mensaje de `error`: «Falta el nombre del equipo» o «Ya hay un equipo con ese nombre».
