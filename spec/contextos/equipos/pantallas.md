# Pantallas del contexto «Equipos»

## Alta de un equipo

- **Id:** `equipos-alta`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-GES-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `equipos.crearEquipo` (`POST /api/equipos`)
- **Qué enseña:** un formulario con el nombre del equipo y, después de un alta, el equipo creado con su `nombre` y su `estado`.
- **Qué hace la persona:** escribe el nombre y da de alta el equipo. Si falla, ve el mensaje del contrato: «Falta el nombre del equipo», «Ya hay un equipo con ese nombre» o «Solo IT puede hacer esto.».
