# 0003. El nombre de un equipo es único

- **Estado:** Propuesto
- **Fecha:** 14/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos equipos no pueden tener el mismo nombre, y dos nombres son el mismo si solo cambian en mayúsculas o en espacios al principio o al final. Dos altas simultáneas con « portátil 07 » y «Portátil 07» no deben crear dos equipos.

## Opciones

1. **Documento con el nombre normalizado como id.** La colección `nombresEquipo` usa como id el nombre sin espacios en los extremos y en minúsculas; el alta lo crea solo si no existe, en la misma transacción que el equipo.
2. **Consulta previa por nombre normalizado.** Buscar un equipo con el mismo nombre normalizado y crearlo si no hay ninguno, dentro de una transacción.

## Decisión

Opción 1: la creación condicional garantiza la unicidad con peticiones simultáneas sin depender de consultas dentro de la transacción.

## Consecuencias

El equipo guarda el nombre tal como lo escribe IT, sin los espacios de los extremos; el id de `nombresEquipo` es solo para la unicidad.
