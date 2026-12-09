# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT da de alta cada equipo con un nombre único. Es la fuente de qué equipos existen y cómo se llaman; no sabe nada de reservas ni préstamos.

## Modelo

- **Equipo** (agregado): `id`, `nombre` (tal como lo escribió IT) y `nombreNormalizado`.
- **Cuenta de IT**: un correo de `CORREOS_IT`; solo ella da de alta equipos.

## Invariantes

- El nombre es obligatorio y no vacío: si falta o está vacío, 400 «Falta el nombre del equipo».
- Dos equipos no comparten el nombre normalizado: el segundo alta recibe 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md)).
- Solo una cuenta de IT da de alta equipos; cualquier otra recibe 403 «Solo IT puede hacer esto.».
- Toda petición sin un token de identidad de Google válido (correo verificado, emitido para el cliente OAuth de la aplicación) recibe 401 «Inicia sesión con Google.».

## Persistencia

- `equipos`: un documento por equipo.
- `nombresEquipo`: un documento por nombre normalizado, creado en la misma transacción que el equipo.

## Dependencias

Ninguna.

Exporta en su `index.ts` `listarEquipos`, `obtenerEquipo` y el tipo `Equipo` para `prestamos`.

## Decisiones

- [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md): unicidad del nombre.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): la API sigue la fijada por el cliente.
