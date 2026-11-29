# Contexto «Equipos»

## Propósito

Guarda los equipos de la oficina que se prestan: su id y su nombre. Da de alta un equipo, solo para una cuenta de IT, y garantiza que no hay dos equipos con el mismo nombre. Dice también qué cuentas son de IT, para este contexto y para los que dependen de él.

## Modelo

- **Equipo** (agregado): `id`, que genera la aplicación, y `nombre`. Guarda también su nombre normalizado.
- **Nombre normalizado** (objeto de valor): el nombre sin espacios al principio ni al final y en minúsculas.
- **Cuenta de IT**: una cuenta cuyo correo está en la variable de entorno `CORREOS_IT`, con los correos separados por comas y sin distinguir mayúsculas.

Este contexto no conoce el estado del equipo: es del contexto `prestamos`. La respuesta del alta lleva `estado: "disponible"` porque un equipo recién creado no tiene ocupación.

El `index.ts` del contexto expone, sin ruta HTTP, la lista de equipos, la consulta de un equipo por su id y la comprobación de si un correo es de una cuenta de IT.

## Invariantes

- El nombre de un equipo es obligatorio: si falta o está vacío, el alta responde 400 «Falta el nombre del equipo».
- No hay dos equipos con el mismo nombre normalizado: « portátil 07 » repite «Portátil 07», y el alta responde 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md)).
- Solo una cuenta de IT da de alta un equipo: cualquier otra recibe 403 «Solo IT puede hacer esto.» y el equipo no se crea.
- Un equipo no se borra ni cambia de nombre.

## Persistencia

A través del puerto de persistencia (`lib/datos.ts`), en colecciones que solo escribe este contexto:

- `equipos_equipos`: un documento por equipo, con su `id`, su `nombre` y su nombre normalizado.
- `equipos_nombres`: un documento por nombre normalizado, codificado para servir de id, con el `id` de su equipo.

El alta lee el documento del nombre y escribe los dos documentos en una transacción.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
- [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md): cómo se garantiza que el nombre de un equipo es único.
- [ADR 0004](../../../docs/adr/0004-la-lista-de-equipos-en-prestamos.md): la lista de equipos con su estado la sirve `prestamos`.
