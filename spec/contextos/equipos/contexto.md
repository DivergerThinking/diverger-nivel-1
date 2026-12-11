# Contexto «Equipos»

## Propósito

Mantiene la lista de equipos de la oficina que se pueden prestar: IT los da de alta con un nombre único. Es la fuente de qué equipos existen; no sabe nada de quién los tiene.

## Modelo

- **Equipo** (agregado): `id` (texto opaco que genera la aplicación) y `nombre` (texto tal como lo escribe IT, sin espacios al principio ni al final).
- **Nombre normalizado** (objeto de valor): el nombre sin espacios al principio ni al final y en minúsculas.

## Invariantes

- Un equipo siempre tiene nombre: un nombre que falta o que queda vacío se rechaza con 400 «Falta el nombre del equipo».
- Dos equipos no comparten nombre normalizado; el segundo alta responde 409 «Ya hay un equipo con ese nombre», también con dos altas a la vez (concurrencia) [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md).
- Solo una cuenta de IT da de alta equipos; cualquier otra recibe 403 «Solo IT puede hacer esto.». Sin sesión válida, 401 «Inicia sesión con Google.».
- Un equipo recién dado de alta está `disponible`.

## Persistencia

- `equipos_equipos`: un documento por equipo, con id el del equipo: `{ id, nombre }`.
- `equipos_nombres`: un documento por nombre normalizado, con id ese nombre: `{ equipoId }`.
- El alta es una transacción: lee `equipos_nombres/<nombre normalizado>` y, si no existe, guarda ese documento y el equipo.

## Dependencias

Ninguna.

Exporta en su `index.ts`, para `prestamos`: `listarEquipos` (todos los equipos), `obtenerEquipo` (un equipo por id, o nada si no existe) y el tipo `Equipo`.

## Decisiones

- [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md): el nombre único se garantiza con un documento por nombre normalizado en una transacción.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
