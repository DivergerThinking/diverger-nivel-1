# 0002. El nombre de un equipo es único

- **Estado:** Propuesto
- **Fecha:** 07/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final; el segundo alta responde 409 «Ya hay un equipo con ese nombre». Dos altas a la vez con el mismo nombre podrían pasar las dos si solo se busca antes de escribir.

## Opciones

1. **Documento de nombre reservado.** Un documento en `nombresEquipo` cuyo id es el nombre normalizado (sin espacios al principio y al final, en minúsculas), creado en la misma transacción que el equipo solo si no existe.
2. **Consulta previa por nombre normalizado.** Buscar el nombre normalizado y crear el equipo si no hay ninguno.

## Decisión

La opción 1: la transacción garantiza la unicidad también con altas simultáneas; la consulta previa no.

## Consecuencias

- El contexto `equipos` guarda el nombre tal como llega y, aparte, su forma normalizada.
- El test de alta incluye « portátil 07 » frente a «Portátil 07».
