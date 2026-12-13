# 0002. El nombre de un equipo no se repite, ni con dos altas a la vez

- **Estado:** Propuesto
- **Fecha:** 13/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos nombres de equipo son el mismo si solo cambian las mayúsculas o los espacios al principio o al final. Comprobar que no existe antes de crear no basta: dos altas simultáneas del mismo nombre podrían pasar las dos.

## Opciones

1. **Transacción de Firestore.** En una transacción se lee el documento de `nombresEquipo` cuyo id es el nombre normalizado y, si no existe, se crean ese documento y el equipo.
2. **Consulta por nombre normalizado y escritura después.** Más simple, pero deja una carrera entre la consulta y la escritura.

## Decisión

Opción 1, con la transacción del puerto de persistencia (`lib/datos.ts`): el id del documento hace de clave única y la transacción falla para la segunda alta, que responde 409 «Ya hay un equipo con ese nombre».

## Consecuencias

El contexto escribe dos colecciones propias en la misma transacción (`equipos` y `nombresEquipo`). Los tests cubren dos altas simultáneas del mismo nombre.
