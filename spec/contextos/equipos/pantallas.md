# Pantallas del contexto «Equipos»

## Alta de equipos

- **Id:** `equipos-alta`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-GES-01
- **Operaciones:** `equipos.crearEquipo` (`POST /api/equipos`), `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** un campo para el nombre del equipo y, tras darlo de alta, el equipo con su `id`, `nombre` y `estado` disponible.
- **Qué hace la persona:** escribe el nombre y lo da de alta; si falta, ve «Falta el nombre del equipo», y si ya existe, «Ya hay un equipo con ese nombre».
