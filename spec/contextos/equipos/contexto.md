# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT da de alta cada equipo con su nombre. Es la referencia de qué equipos existen para el resto de la aplicación.

## Modelo

- **Equipo** (agregado): `id`, generado al darlo de alta, y **nombre del equipo**.
- El nombre normalizado (sin espacios al principio ni al final y en minúsculas) se guarda aparte para comprobar que no se repite.

## Invariantes

- Un equipo siempre tiene nombre; un nombre que falta o está vacío se rechaza con 400 «Falta el nombre del equipo».
- No hay dos equipos con el mismo nombre normalizado; el segundo se rechaza con 409 «Ya hay un equipo con ese nombre». (concurrencia: dos altas simultáneas con el mismo nombre; [ADR 0004](../../../docs/adr/0004-nombre-de-equipo-unico.md))
- Solo una cuenta de IT da de alta equipos; cualquier otra recibe 403 «Solo IT puede hacer esto.».
- Toda operación necesita una sesión válida; sin ella responde 401 «Inicia sesión con Google.».

## Persistencia

- Colección `equipos`: un documento por equipo, con `nombre` y `nombreNormalizado`.
- Colección `nombresDeEquipo`: un documento por nombre normalizado, cuyo id es ese nombre, creado en la misma transacción que el equipo.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente.
- [ADR 0003](../../../docs/adr/0003-el-listado-de-equipos-en-prestamos.md): el listado de equipos lo sirve `prestamos`.
- [ADR 0004](../../../docs/adr/0004-nombre-de-equipo-unico.md): el nombre único se garantiza con un documento por nombre.
