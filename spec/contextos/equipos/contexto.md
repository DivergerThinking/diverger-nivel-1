# Contexto «Equipos»

## Propósito

Guarda el inventario de equipos de la oficina: IT da de alta cada equipo con su nombre. También decide qué cuentas son de IT, a partir de la variable de entorno `CORREOS_IT`, para este contexto y para los que dependen de él.

## Modelo

- **Equipo** (agregado): `id`, `nombre` y su nombre normalizado.
- **Cuenta de IT** (valor): un correo de la lista `CORREOS_IT`, separada por comas, comparado sin distinguir mayúsculas.

## Invariantes

- El nombre del equipo es obligatorio: si falta o está vacío, 400 «Falta el nombre del equipo».
- Dos equipos no comparten nombre normalizado: si ya existe, 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md)).
- Solo una cuenta de IT da de alta equipos; cualquier otra cuenta recibe 403 «Solo IT puede hacer esto.».
- Sin un token válido, 401 «Inicia sesión con Google.» (lo comprueba la plantilla para todas las rutas).
- Un equipo recién dado de alta está disponible.

## Persistencia

- `equipos_equipos/<id>`: el equipo con `id`, `nombre` y `nombreNormalizado`.
- `equipos_nombres/<nombre normalizado>`: el id del equipo con ese nombre. Se crea en la misma transacción que el equipo.

## Dependencias

Ninguna.

Exporta en `src/equipos/index.ts`: `listarEquipos`, `obtenerEquipo`, `esCuentaDeIT` y el tipo `Equipo`, que usa el contexto `prestamos`.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): la ruta y los errores son los de la API fijada por el cliente.
- [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md): unicidad del nombre con un índice por nombre normalizado.
- [ADR 0004](../../../docs/adr/0004-listado-de-equipos-en-prestamos.md): el listado con estado lo sirve `prestamos`.
