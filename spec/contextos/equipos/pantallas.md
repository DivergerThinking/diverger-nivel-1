# Pantallas del contexto «Equipos»

## Alta de equipo

- **Id:** `equipos-alta`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-IT-01
- **Operaciones:** `equipos.crearEquipo` (`POST /api/equipos`), `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** un formulario con el nombre del equipo y, tras darlo de alta, el equipo creado con su `nombre` y su `estado` disponible.
- **Qué hace la persona:** escribe el nombre y lo da de alta; si falla ve «Falta el nombre del equipo» o «Ya hay un equipo con ese nombre».
