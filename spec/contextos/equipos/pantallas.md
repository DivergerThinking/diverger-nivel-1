# Pantallas del contexto «Equipos»

## Alta de equipos

- **Id:** `equipos-alta`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-INV-01, HU-ACC-02
- **Operaciones:** `equipos.crearEquipo` (`POST /api/equipos`): HU-INV-01, HU-ACC-02; `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02
- **Qué enseña:** un formulario con el nombre del equipo y, tras darlo de alta, el `id`, el `nombre` y el `estado` del equipo nuevo.
- **Qué hace la persona:** escribe el nombre y da de alta el equipo. Si falla, ve el mensaje del contrato: «Falta el nombre del equipo», «Ya hay un equipo con ese nombre» o «Solo IT puede hacer esto.».
