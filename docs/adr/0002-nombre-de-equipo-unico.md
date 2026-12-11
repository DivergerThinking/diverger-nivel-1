# 0002. El nombre de un equipo es único

- **Estado:** Propuesto
- **Fecha:** 11/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final: « portátil 07 » repite «Portátil 07», y el alta responde 409 «Ya hay un equipo con ese nombre». Dos altas a la vez con el mismo nombre podrían pasar las dos si solo se comprueba antes de escribir.

## Opciones

1. **Documento por nombre normalizado en una transacción.** La colección `equipos_nombres` usa como id el nombre sin espacios al principio ni al final y en minúsculas. El alta lee ese documento y, si no existe, lo crea junto con el equipo en la misma transacción.
2. **Comprobar la lista de equipos antes de guardar.** Más sencillo, pero dos altas simultáneas pueden crear el mismo nombre.

## Decisión

La opción 1: garantiza la regla también con peticiones a la vez y solo lee un documento por id, que es lo que el puerto ofrece dentro de una transacción.

## Consecuencias

- El alta normaliza el nombre (quita los espacios del principio y del final y lo pasa a minúsculas) para el id del documento, y guarda el nombre tal como llega, sin esos espacios.
- `equipos_nombres` solo la escribe el contexto `equipos`.
