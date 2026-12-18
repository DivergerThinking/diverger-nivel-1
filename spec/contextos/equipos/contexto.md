# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT los da de alta con un nombre único. Los demás contextos leen los equipos a través de su `index.ts`.

## Modelo

- **Equipo** (agregado): `id`, `nombre` y `nombre normalizado`.
- **Nombre normalizado** (objeto de valor): el nombre sin espacios en los extremos y en minúsculas.

## Invariantes

- El nombre es obligatorio: si falta o está vacío, el alta responde 400 «Falta el nombre del equipo».
- Dos equipos no tienen el mismo nombre normalizado; el alta de uno repetido responde 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md)).
- Solo una cuenta de IT da de alta equipos; cualquier otra recibe 403 «Solo IT puede hacer esto.».
- Un equipo recién dado de alta está disponible.

## Persistencia

- `equipos`: un documento por equipo (`id`, `nombre`, `nombreNormalizado`).
- `nombresDeEquipo`: un documento por nombre normalizado con el id del equipo. El alta los lee y escribe en una transacción del puerto de persistencia.

## Dependencias

Ninguna.

Exporta en `index.ts`: `listarEquipos`, `obtenerEquipo` y el tipo `Equipo`, que usa el contexto `prestamos`.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-api-fijada-por-el-cliente.md): la ruta y los errores siguen la API fijada por el cliente.
- [ADR 0003](../../../docs/adr/0003-nombre-de-equipo-unico.md): nombre de equipo único con un documento por nombre normalizado.
