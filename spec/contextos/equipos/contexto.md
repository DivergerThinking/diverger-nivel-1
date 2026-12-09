# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT da de alta cada equipo con un nombre único. Los demás contextos leen de aquí qué equipos existen y cómo se llaman.

## Modelo

- **Equipo** (agregado): `id`, `nombre`.
- **Nombre del equipo** (objeto de valor): texto no vacío; su forma normalizada (sin espacios al principio ni al final y en minúsculas) identifica el nombre.

## Invariantes

- Un equipo siempre tiene nombre: sin nombre o con nombre vacío, 400 «Falta el nombre del equipo».
- No hay dos equipos con el mismo nombre normalizado: 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md)).
- Solo una cuenta de IT da de alta equipos: con otra cuenta, 403 «Solo IT puede hacer esto.».

## Persistencia

- `equipos/{id}`: `nombre`.
- `nombresEquipo/{nombreNormalizado}`: `idEquipo`. Se crea en la misma transacción que el equipo.

## Dependencias

Ninguna.

Exporta en su `index.ts`: `listarEquipos` y `obtenerEquipo`, que usa `prestamos`.

## Decisiones

- [ADR 0002](../../../docs/adr/0002-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
- [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md): unicidad del nombre con un documento por nombre normalizado.
