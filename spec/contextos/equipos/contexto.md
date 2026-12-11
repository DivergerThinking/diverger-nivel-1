# Contexto «Equipos»

## Propósito

Mantiene el inventario de equipos de la oficina: IT da de alta cada equipo con un nombre único. Los demás contextos leen de aquí qué equipos existen y cómo se llaman.

## Modelo

- **Equipo** (agregado): `id` generado por la aplicación y **Nombre del equipo**.

## Invariantes

- El nombre del equipo es obligatorio y no vacío; si falta, 400 «Falta el nombre del equipo».
- No hay dos equipos con el mismo nombre, comparando sin mayúsculas ni espacios al principio o al final; si se repite, 409 «Ya hay un equipo con ese nombre».
- Solo una cuenta de IT da de alta equipos; las demás reciben 403 «Solo IT puede hacer esto.».
- Un equipo recién dado de alta está disponible.

## Persistencia

- Colección `equipos`, escrita solo por este contexto: `{ id, nombre, nombreNormalizado }`. `nombreNormalizado` (minúsculas y sin espacios en los extremos) sostiene la unicidad del nombre.

## Dependencias

Ninguna.

## Decisiones

- [ADR 0002](../../../docs/adr/0002-api-fijada-por-el-cliente.md): la ruta y los errores son los del cliente.
