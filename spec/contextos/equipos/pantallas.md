# Pantallas del contexto «Equipos»

## Dar de alta un equipo

- **Id:** `equipos-alta`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-EQU-01, HU-ACC-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-EQU-01, HU-ACC-02; `equipos.crearEquipo` (`POST /api/equipos`): HU-EQU-01, HU-ACC-02
- **Qué enseña:** un formulario con el nombre del equipo y, después del alta, un aviso con el `nombre` y el `estado` del equipo creado.
- **Qué hace la persona:** escribe el `nombre` y da de alta el equipo. Si falla, ve el mensaje de la API tal cual: «Falta el nombre del equipo», «Ya hay un equipo con ese nombre» o «Solo IT puede hacer esto.».
