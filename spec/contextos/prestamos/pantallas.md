# Pantallas del contexto «Préstamos»

## Equipos

- **Id:** `prestamos-equipos`
- **Quién la ve:** cualquier persona con la sesión iniciada; sin sesión ve «Inicia sesión con Google.» y el botón para entrar con Google.
- **Historias:** HU-ACC-01, HU-INV-02, HU-PRE-01, HU-PRE-06, HU-PRE-02
- **Operaciones:** `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.solicitarEquipo` (`POST /api/equipos/{id}/solicitud`)
- **Qué enseña:** la lista de equipos con su nombre y su estado (`disponible`, `reservado` o `prestado`) y, si está reservado o prestado, la persona y la fecha de devolución.
- **Qué hace la persona:** en un equipo disponible, elige la fecha de devolución y lo pide; el equipo pasa a reservado a su nombre. Si falla ve el mensaje de la API: «Falta la fecha de devolución», «La fecha de devolución no es válida», «La fecha de devolución ya ha pasado», «El equipo no está disponible» o «No existe el equipo».

## Gestión de préstamos

- **Id:** `prestamos-gestion`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-ACC-02, HU-PRE-03, HU-PRE-04, HU-PRE-05, HU-PRE-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.entregarEquipo` (`POST /api/equipos/{id}/entrega`), `prestamos.prestarEquipo` (`POST /api/equipos/{id}/prestamo`), `prestamos.registrarDevolucion` (`POST /api/equipos/{id}/devolucion`)
- **Qué enseña:** la lista de equipos con su estado, persona y fecha de devolución, con la acción que toca a cada uno: entregar si está reservado, prestar en el mostrador si está disponible y apuntar la devolución si está prestado.
- **Qué hace la persona:** entrega un equipo reservado; presta uno disponible indicando el correo de la persona y la fecha de devolución (también una fecha pasada); apunta la devolución de uno prestado. Si falla ve el mensaje de la API: «El equipo no está reservado», «Faltan la persona o la fecha de devolución», «La fecha de devolución no es válida», «El equipo no está disponible», «El equipo no está prestado» o «No existe el equipo».

## Préstamos vencidos

- **Id:** `prestamos-vencidos`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-CTL-01
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`)
- **Qué enseña:** los equipos prestados cuya fecha de devolución es anterior a hoy, del más antiguo al más reciente, con su nombre, la persona y la fecha de devolución.
- **Qué hace la persona:** nada; solo los consulta.

## Historial de un equipo

- **Id:** `prestamos-historial`
- **Quién la ve:** solo IT (lo dice `prestamos.listarVencidos`, que responde 403 a quien no es de IT).
- **Historias:** HU-CTL-02
- **Operaciones:** `prestamos.listarVencidos` (`GET /api/prestamos/vencidos`), `prestamos.listarEquipos` (`GET /api/equipos`), `prestamos.consultarHistorial` (`GET /api/equipos/{id}/historial`)
- **Qué enseña:** para el equipo elegido de la lista, sus préstamos del más reciente al más antiguo, cada uno con la persona, la fecha de devolución y el estado (`reservado`, `prestado` o `devuelto`).
- **Qué hace la persona:** elige un equipo y consulta su historial. Si el equipo no existe ve «No existe el equipo».
