# 0002. El nombre de un equipo no se repite

- **Estado:** Propuesto
- **Fecha:** 06/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final; el alta de un nombre repetido responde 409 «Ya hay un equipo con ese nombre». Dos altas a la vez con el mismo nombre podrían pasar las dos la comprobación previa.

## Opciones

1. **Documento de nombre con id normalizado.** Un documento en `nombresEquipo` cuyo id es el nombre sin espacios en los extremos y en minúsculas, creado solo si no existe en la misma transacción que el equipo.
2. **Consulta previa por nombre normalizado.** Buscar un equipo con el mismo nombre normalizado antes de crearlo, sin reserva del nombre.

## Decisión

Opción 1: la base garantiza la unicidad aunque lleguen dos altas a la vez; la opción 2 deja una carrera entre la consulta y la escritura.

## Consecuencias

- El nombre se normaliza con una única función del contexto `equipos`, probada con « portátil 07 » frente a «Portátil 07».
- El equipo guarda el nombre tal como se dio en el alta.
