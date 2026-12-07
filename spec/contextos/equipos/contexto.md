# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT los da de alta con un nombre único. Los demás contextos leen los equipos a través de su `index.ts`.

## Modelo

- **Equipo** (agregado): `id`, `nombre` y su **nombre normalizado**.

## Invariantes

- Un equipo tiene siempre un nombre no vacío.
- Dos equipos no comparten el **nombre normalizado** (concurrencia, [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md)).
- Solo una **cuenta de IT** da de alta equipos; con cualquier otra cuenta, 403.
- Toda operación exige un token de identidad de Google válido, con el correo verificado y emitido para el cliente OAuth de la aplicación; sin él, 401.

## Persistencia

- `equipos`: un documento por equipo.
- `nombresEquipo`: un documento por nombre normalizado, creado en la misma transacción que el equipo.

Solo este contexto escribe en estas colecciones, a través del puerto de persistencia.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md): unicidad del nombre.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): la API fijada por el cliente.
