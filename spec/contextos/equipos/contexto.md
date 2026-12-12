# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT da de alta cada equipo con un nombre único. Los demás contextos consultan aquí qué equipos existen y cómo se llaman.

## Modelo

- **Equipo** (agregado): `id` (texto generado), `nombre` (texto, el que escribió IT) y `nombreNormalizado` (en minúsculas y sin espacios al principio ni al final, para comparar nombres).

## Invariantes

- El nombre del equipo es obligatorio y no puede estar vacío: si falta, 400 «Falta el nombre del equipo».
- No hay dos equipos con el mismo nombre normalizado: si se repite, 409 «Ya hay un equipo con ese nombre». (concurrencia) Dos altas a la vez con el mismo nombre no pueden salir bien las dos: el id del documento de unicidad es el nombre normalizado y solo se crea si no existe, como decide el [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md) para los préstamos activos.
- Solo una cuenta de IT da de alta equipos: con otra cuenta, 403 «Solo IT puede hacer esto.».
- Toda petición necesita un token de Google válido: sin él, 401 «Inicia sesión con Google.».

## Persistencia

- `equipos`: un documento por equipo, con su id.
- `nombresDeEquipo`: un documento por nombre normalizado, con el id del equipo; se crea solo si no existe, en la misma escritura atómica que el equipo.

Solo este contexto escribe en ellas, a través del puerto de persistencia del golden path.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md): crear si no existe para que dos escrituras a la vez no repitan un valor único.
- [ADR 0002](../../../docs/adr/0002-api-fijada-por-el-cliente.md): la API es la que fijó el cliente.
