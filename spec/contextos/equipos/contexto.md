# Contexto «Equipos»

## Propósito

Guarda el inventario de equipos de la oficina: IT los da de alta con un nombre único. Los demás contextos leen los equipos a través de su `index.ts`.

## Modelo

- **Equipo** (agregado): `id`, **Nombre del equipo** tal como llegó y su forma normalizada (sin espacios al principio ni al final y en minúsculas) para detectar repetidos.

## Invariantes

- Un equipo siempre tiene un nombre no vacío.
- No hay dos equipos con el mismo nombre normalizado, ni siquiera con dos altas a la vez; la segunda recibe 409 «Ya hay un equipo con ese nombre». (concurrencia, [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md))
- Solo una **Cuenta de IT** puede dar de alta un equipo; cualquier otra recibe 403 «Solo IT puede hacer esto.».

## Persistencia

- Colección `equipos`: un documento por equipo con `nombre` y `nombreNormalizado`.
- Colección `nombresEquipo`: un documento por nombre normalizado con el `id` del equipo, creado en la misma transacción que el equipo.

## Dependencias

Ninguna.

Exporta en su `index.ts`: `listarEquipos` y `obtenerEquipo`, que usa `prestamos`.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-inventario.md): la API sigue la que fija el inventario de IT.
- [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md): el nombre único se garantiza con un documento por nombre normalizado.
