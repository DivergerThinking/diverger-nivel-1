# 0002. El nombre de un equipo es único sin distinguir mayúsculas ni espacios

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final: « portátil 07 » repite «Portátil 07» y recibe 409 «Ya hay un equipo con ese nombre». Dos altas a la vez con el mismo nombre no pueden salir bien las dos.

## Opciones

1. **Nombre normalizado como clave.** Al dar de alta, se calcula el nombre sin espacios al principio ni al final y en minúsculas, y se crea en una transacción un documento de índice cuyo id es ese nombre normalizado junto con el equipo; si el índice ya existe, la transacción falla y se responde 409.
2. **Consulta previa por nombre normalizado.** Se busca un equipo con el mismo nombre normalizado y, si no hay, se crea. Dos altas simultáneas podrían pasar las dos.

## Decisión

Opción 1: garantiza la unicidad también con peticiones simultáneas.

## Consecuencias

- El contexto `equipos` guarda el índice de nombres normalizados en su propia colección.
- El nombre que se devuelve es el que escribió IT, sin los espacios del principio y del final. [SUPUESTO]
