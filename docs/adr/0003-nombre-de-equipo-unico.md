# 0003. Dos equipos no tienen el mismo nombre

- **Estado:** Propuesto
- **Fecha:** 18/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final, y el alta de un nombre repetido responde 409 «Ya hay un equipo con ese nombre». Dos altas a la vez con el mismo nombre podrían pasar las dos la comprobación.

## Opciones

1. **Documento por nombre normalizado en una transacción.** El alta lee y escribe `nombresDeEquipo/{nombre normalizado}` y el equipo en la misma transacción del puerto de persistencia.
2. **Buscar el nombre en la colección de equipos antes de escribir**, sin transacción.

## Decisión

La opción 1. El nombre normalizado (sin espacios en los extremos y en minúsculas) es la clave del documento, así que dos altas a la vez chocan en la transacción. La opción 2 deja pasar las dos.

## Consecuencias

- El alta guarda el nombre tal como llega, sin los espacios de los extremos, y la clave normalizada aparte.
- Hay un test con « portátil 07 » después de «Portátil 07».
