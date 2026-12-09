# Contexto «Equipos»

## Propósito

Mantiene el catálogo de equipos de la oficina: IT los da de alta con un nombre único. Es la fuente de qué equipos existen y cómo se llaman.

## Modelo

- **Equipo** (agregado): `id`, `nombre`.
- **Nombre normalizado** (objeto valor): el nombre sin espacios al principio ni al final y en minúsculas.

## Invariantes

- El nombre de un equipo es obligatorio y no está vacío; si falta, 400 «Falta el nombre del equipo».
- Dos equipos nunca tienen el mismo nombre normalizado; el segundo recibe 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md)).
- Solo una cuenta de IT da de alta equipos; cualquier otra recibe 403 «Solo IT puede hacer esto.».
- Toda operación exige sesión con el token de identidad de Google; sin él, 401 «Inicia sesión con Google.».

## Persistencia

- `equipos`: un documento por equipo con `nombre`.
- `equiposNombres`: índice cuyo id es el nombre normalizado y que apunta al id del equipo; se crea en la misma transacción que el equipo.

Todo se lee y se escribe a través del puerto de persistencia `lib/datos.ts`.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md): unicidad del nombre normalizado.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): la ruta y los errores siguen la API fijada por el cliente.
