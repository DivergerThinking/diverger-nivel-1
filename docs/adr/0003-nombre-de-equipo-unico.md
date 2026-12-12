# 0003. El nombre de un equipo es único sin distinguir mayúsculas ni espacios

- **Estado:** Propuesto
- **Fecha:** 12/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final, y un nombre repetido responde 409 «Ya hay un equipo con ese nombre». Dos altas a la vez con el mismo nombre podrían pasar las dos si solo se consulta antes de escribir.

## Opciones

1. **Documento por nombre normalizado.** Al dar de alta, una transacción crea el equipo y un documento `nombresEquipo/{nombreNormalizado}` (sin espacios al principio y al final, en minúsculas) solo si este no existe.
2. **Consulta previa por nombre normalizado.** Buscar un equipo con el mismo nombre normalizado y crear el nuevo si no hay ninguno.

## Decisión

Opción 1. La existencia del documento del nombre decide dentro de la transacción, así que dos altas simultáneas no pueden crear dos equipos con el mismo nombre.

## Consecuencias

- El contexto `equipos` escribe en `equipos` y en `nombresEquipo` en la misma transacción.
- La opción 2 queda descartada porque no resiste dos altas a la vez.
