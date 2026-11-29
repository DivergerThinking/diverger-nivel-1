# 0003. El nombre de un equipo es único

- **Estado:** Propuesto
- **Fecha:** 29/11/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final. El alta de un nombre repetido recibe 409 «Ya hay un equipo con ese nombre». Si dos altas con el mismo nombre llegan a la vez, listar los equipos y comparar antes de escribir dejaría pasar las dos.

## Opciones

1. **Documento por nombre normalizado, en una transacción.** Una colección de nombres cuyo id de documento es el nombre normalizado (sin espacios al principio ni al final, en minúsculas y codificado para servir de id). El alta lee ese documento y, si no existe, lo escribe junto con el equipo en la misma transacción.
2. **Listar y comparar.** El alta lista los equipos, compara los nombres normalizados y escribe si no hay ninguno igual.

## Decisión

La opción 1. La opción 2 no garantiza la regla con dos altas a la vez; la transacción sobre un documento con id fijo sí.

## Consecuencias

- `equipos` escribe dos colecciones: la de equipos y la de nombres.
- El nombre normalizado se codifica antes de usarlo como id de documento, porque un nombre puede llevar caracteres que un id no admite, como «/».
- Hay tests del alta con « portátil 07 » cuando ya existe «Portátil 07».
