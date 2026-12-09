# 0002. El nombre de un equipo es único sin distinguir mayúsculas ni espacios extremos

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final: « portátil 07 » repite «Portátil 07», y la respuesta es 409 «Ya hay un equipo con ese nombre». Dos altas simultáneas con el mismo nombre no pueden salir bien las dos.

## Opciones

1. **Documento por nombre normalizado.** Al dar de alta, una transacción crea el equipo y un documento en `nombresEquipo` cuyo id es el nombre sin espacios extremos y en minúsculas; falla si ya existe.
2. **Consulta antes de escribir.** Buscar el nombre normalizado en `equipos` y crear el equipo si no aparece.

## Decisión

Opción 1: el id del documento garantiza la unicidad también con peticiones simultáneas; la opción 2 deja pasar dos altas a la vez.

## Consecuencias

- La normalización (quitar espacios extremos y pasar a minúsculas) está en una sola función del contexto, con sus tests.
- El nombre se guarda y se devuelve tal como lo escribió IT, sin espacios extremos.
