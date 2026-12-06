# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT da de alta cada equipo con un nombre único. El resto de la aplicación consulta aquí qué equipos existen.

## Modelo

- **Equipo** (agregado): id generado y **Nombre del equipo** tal como se dio en el alta.
- **Nombre del equipo** (valor): se compara sin mayúsculas ni espacios en los extremos.

## Invariantes

- Un equipo siempre tiene nombre: un nombre ausente o vacío se rechaza con 400 «Falta el nombre del equipo».
- No hay dos equipos con el mismo nombre normalizado, aunque se den de alta a la vez: el segundo recibe 409 «Ya hay un equipo con ese nombre» (concurrencia, [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md)).
- Solo una **Cuenta de IT** da de alta equipos; cualquier otra cuenta recibe 403 «Solo IT puede hacer esto.».

## Persistencia

- `equipos`: un documento por equipo (`id`, `nombre`).
- `nombresEquipo`: un documento por nombre normalizado, creado en la misma transacción que el equipo.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0002](../../../docs/adr/0002-nombre-de-equipo-unico.md): unicidad del nombre con un documento por nombre normalizado.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): el contrato sigue la API fijada por el cliente.
