# 0004. El nombre de un equipo no se repite

- **Estado:** Propuesto
- **Fecha:** 06/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final, y el segundo alta responde 409 «Ya hay un equipo con ese nombre». Si dos altas con el mismo nombre llegan a la vez, buscar y después escribir dejaría pasar las dos.

## Opciones

1. **Documento por nombre normalizado.** La colección `nombresDeEquipo` usa el nombre normalizado como id; el alta lo crea solo si no existe, en la misma transacción que el equipo.
2. **Consulta dentro de una transacción.** Buscar por `nombreNormalizado` en la transacción y crear si no hay ninguno.

## Decisión

Opción 1: la clave del documento garantiza la unicidad aunque las consultas de una transacción de Firestore no bloqueen la ausencia de resultados.

## Consecuencias

- Normalizar el nombre es una función única del contexto, usada al crear y al comparar.
- El puerto de persistencia tiene que ofrecer «crear si no existe» dentro de una transacción (lo mismo que pide el ADR 0002).
