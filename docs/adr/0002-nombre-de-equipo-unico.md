# 0002. El nombre de un equipo es único

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final; el segundo alta recibe 409 «Ya hay un equipo con ese nombre». Dos altas simultáneas del mismo nombre no deben salir bien las dos.

## Opciones

1. **Documento por nombre normalizado.** Una colección `nombresEquipo` cuyo id es el nombre sin espacios en los extremos y en minúsculas; el alta crea ese documento y el equipo en una transacción, y falla si ya existe.
2. **Consulta previa.** Buscar el nombre normalizado antes de crear el equipo.

## Decisión

Opción 1: la creación condicional del documento garantiza la unicidad también con dos altas a la vez; la opción 2 deja una ventana entre la consulta y la escritura.

## Consecuencias

- El equipo guarda el nombre tal como lo escribió IT y, aparte, su forma normalizada.
- Los tests cubren « portátil 07 » frente a «Portátil 07».
