# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT da de alta cada equipo con un nombre que no se repite. Los demás contextos leen los equipos a través de su `index.ts`.

## Modelo

- **Equipo** (agregado): id, nombre y nombre normalizado.
- **Nombre normalizado** (objeto de valor): el nombre en minúsculas y sin espacios al principio ni al final.
- **Cuenta de IT**: la que está en `CORREOS_IT`; solo ella da de alta equipos.

## Invariantes

- Todas las operaciones exigen sesión con un token de identidad de Google válido; sin él responden 401 con «Inicia sesión con Google.».
- Solo una cuenta de IT da de alta equipos; las demás reciben 403 con «Solo IT puede hacer esto.».
- El nombre no falta ni está vacío; si no, 400 con «Falta el nombre del equipo».
- Dos equipos no comparten nombre normalizado, ni con dos altas a la vez; la segunda recibe 409 con «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md)).
- Un equipo recién dado de alta está disponible.

## Persistencia

- `equipos`: un documento por equipo con `id`, `nombre` y `nombreNormalizado`.
- `nombresEquipo`: un documento por nombre normalizado (id = nombre normalizado) con el id del equipo. Se crea en la misma transacción que el equipo, a través del puerto `lib/datos.ts`.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): la ruta del alta sigue la API fijada por el cliente.
- [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md): unicidad del nombre con una transacción.
