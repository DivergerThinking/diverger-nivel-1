# Pantallas del contexto «Equipos»

## Alta de equipos

- **Id:** `equipos-alta`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-EQU-01, HU-ACC-02
- **Operaciones:** `equipos.crearEquipo` (`POST /api/equipos`): HU-EQU-01, HU-ACC-02; `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`): HU-ACC-02
- **Qué enseña:** un formulario con el `nombre` del equipo y, tras el alta, el equipo creado con su `nombre` y su `estado` «disponible».
- **Qué hace la persona:** escribe el nombre y da de alta el equipo. Si falta el nombre ve «Falta el nombre del equipo»; si se repite, «Ya hay un equipo con ese nombre».
