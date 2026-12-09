# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT los da de alta con un nombre que no se repite. Los demás contextos lo consultan para saber qué equipos existen y cómo se llaman.

## Modelo

- **Equipo** (agregado): id, nombre.
- **Nombre normalizado** (objeto valor): el nombre sin espacios extremos y en minúsculas.

## Invariantes

- Solo una cuenta de IT da de alta equipos; las demás reciben 403 «Solo IT puede hacer esto.».
- El nombre es obligatorio y no vacío: si falta, 400 «Falta el nombre del equipo».
- Dos equipos no comparten nombre normalizado: si se repite, 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md)).

## Persistencia

- `equipos`: un documento por equipo (id, nombre).
- `nombresEquipo`: un documento por nombre normalizado, creado en la misma transacción que el equipo.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md): nombre único con un documento por nombre normalizado.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): la API sigue la fijada por el cliente.
