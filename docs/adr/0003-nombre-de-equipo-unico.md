# 0003. El nombre de un equipo es único

- **Estado:** Propuesto
- **Fecha:** 26/12/2026
- **Contexto delimitado:** equipos

## Contexto

No puede haber dos equipos con el mismo nombre, sin contar mayúsculas ni espacios al principio o al final. Dos altas a la vez con « portátil 07 » y «Portátil 07» podrían pasar las dos si solo se busca el nombre antes de escribir.

## Opciones

1. **Documento por nombre normalizado.** `nombresEquipo/{nombreNormalizado}` se crea en la misma transacción que el equipo y solo si no existe.
2. **Consulta y escritura en una transacción** sobre la colección `equipos`, filtrando por `nombreNormalizado`.

## Decisión

Opción 1: la existencia de un documento por id es la comprobación más simple y Firestore la hace atómica; las consultas dentro de transacciones son más caras y difíciles de probar.

## Consecuencias

- El alta escribe dos documentos en una transacción del puerto de persistencia.
- Si llegan dos altas con el mismo nombre, una recibe 201 y la otra 409 «Ya hay un equipo con ese nombre».
