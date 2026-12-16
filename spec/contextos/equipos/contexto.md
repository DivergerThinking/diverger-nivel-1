# Contexto «Equipos»

## Propósito

Guarda qué equipos hay en la oficina y garantiza que cada nombre sea único. También decide qué cuentas son de IT, para sus operaciones y para las de los contextos que dependen de él. No sabe quién tiene cada equipo.

## Modelo

- **Equipo** (agregado): `id`, un UUID que genera la aplicación, y `nombre`. No se borra ni cambia de nombre.
- **Nombre normalizado** (objeto de valor): el nombre en minúsculas y sin espacios al principio ni al final. Solo sirve para comparar.
- **Cuenta de IT** (objeto de valor): un correo de la lista de `CORREOS_IT`.

## Invariantes

- Un equipo siempre tiene nombre. Si falta, está vacío, solo tiene espacios o no es texto, la respuesta es 400 «Falta el nombre del equipo».
- Dos equipos no tienen el mismo nombre normalizado, tampoco con dos altas a la vez: una recibe 201 y la otra, 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0003](../../../docs/adr/0003-un-documento-por-nombre-de-equipo.md)).
- Un equipo recién dado de alta está disponible.
- Solo una cuenta de IT da de alta equipos. Las demás reciben 403 «Solo IT puede hacer esto.», antes de mirar los datos de la petición.
- Las cuentas de IT salen de `CORREOS_IT`, con los correos separados por comas, y se comparan sin distinguir mayúsculas. Sin la variable, nadie es de IT.
- Todos los errores son `{"error": "<mensaje>"}`. Un cuerpo ausente o que no es un objeto JSON cuenta como un nombre que falta.

## Persistencia

Colecciones de Firestore, que solo escribe este contexto, a través de `lib/datos.ts`:

| Colección | Id del documento | Contenido |
|---|---|---|
| `equipos_equipos` | `id` del equipo | `id`, `nombre` |
| `equipos_nombres` | SHA-256 en hexadecimal del nombre normalizado | `equipoId` |

El alta es una transacción: lee el documento del nombre y, si no existe, escribe el del nombre y el del equipo.

Un id que no tiene forma de UUID no llega a la base: `obtenerEquipo` responde que no existe.

## Dependencias

Ninguna.

Lo que ofrece a otros contextos desde `src/equipos/index.ts`, siempre con el almacén que recibe de quien llama:

- `listarEquipos(almacen)`: todos los equipos, con `id` y `nombre`.
- `obtenerEquipo(almacen, id)`: un equipo, o `undefined` si no existe.
- `esDeIT(correo)`: si el correo es de una cuenta de IT.
- `Device`: el tipo de un equipo, con `id` y `nombre`.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
- [ADR 0003](../../../docs/adr/0003-un-documento-por-nombre-de-equipo.md): un documento por nombre de equipo.
- [ADR 0004](../../../docs/adr/0004-el-permiso-de-it-lo-comprueba-equipos.md): este contexto comprueba el permiso de IT.
