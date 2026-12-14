# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT da de alta cada equipo con su nombre. También aplica el acceso común a toda la aplicación: inicio de sesión con Google y operaciones reservadas a IT.

## Modelo

- **Equipo** (agregado): `id`, **nombre del equipo**.
- **Empleado**: cualquier cuenta con un token de Google válido; su correo es la persona de cada operación.
- **IT**: empleado cuyo correo está en la variable de entorno `CORREOS_IT`, separada por comas, comparada sin distinguir mayúsculas.

## Invariantes

- Toda petición sin un token de identidad de Google válido, con el correo verificado y emitido para el cliente OAuth de la aplicación, responde 401 con `{"error": "Inicia sesión con Google."}`.
- Una operación «Solo IT» pedida por una cuenta que no es de IT responde 403 con `{"error": "Solo IT puede hacer esto."}`.
- El nombre del equipo es obligatorio y no vacío: si falta, 400 con `{"error": "Falta el nombre del equipo"}`.
- Dos equipos no tienen el mismo nombre, sin distinguir mayúsculas ni espacios en los extremos; si se repite, 409 con `{"error": "Ya hay un equipo con ese nombre"}` (concurrencia, [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md)).
- Un equipo nuevo está `disponible`.

## Persistencia

- `equipos`: un documento por equipo con `nombre`.
- `nombresEquipo`: un documento por nombre normalizado (sin espacios en los extremos y en minúsculas), creado en la misma transacción que el equipo y solo si no existe.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-inventario.md): la API sigue la que fija el inventario de IT.
- [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md): el nombre de un equipo es único.
- [ADR 0004](../../../docs/adr/0004-estado-del-equipo-en-prestamos.md): el estado del equipo lo sirve el contexto de préstamos; este contexto exporta `listarEquipos` y `obtenerEquipo`.
