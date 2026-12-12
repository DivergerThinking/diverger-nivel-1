# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina que se prestan: IT da de alta cada equipo con un nombre único. Es la fuente de qué equipos existen y cómo se llaman.

## Modelo

- **Equipo** (agregado): `id`, `nombre` y su **nombre normalizado**.
- **Cuenta de IT**: un correo de la variable de entorno `CORREOS_IT`.

## Invariantes

- Solo una cuenta de IT da de alta un equipo; cualquier otra recibe 403 «Solo IT puede hacer esto.».
- El nombre de un equipo no está vacío: si falta o está vacío, 400 «Falta el nombre del equipo».
- No hay dos equipos con el mismo nombre normalizado, ni siquiera con dos altas a la vez: 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md)).
- Un equipo recién dado de alta está disponible.

## Persistencia

- `equipos/{id}`: `nombre` y `nombreNormalizado`.
- `nombresEquipo/{nombreNormalizado}`: `equipoId`. Se crea en la misma transacción que el equipo, solo si no existe.

Solo este contexto escribe en estas colecciones, a través del puerto de persistencia `lib/datos.ts`.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): la ruta y los errores siguen la API fijada por el cliente.
- [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md): el nombre único se garantiza con un documento por nombre normalizado.
