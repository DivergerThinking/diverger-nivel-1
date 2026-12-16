# 0003. El nombre único de un equipo se guarda en un documento propio

- **Estado:** Propuesto
- **Fecha:** 16/12/2026
- **Contexto delimitado:** equipos

## Contexto

Dos equipos no pueden tener el mismo nombre, sin distinguir mayúsculas ni espacios al principio o al final. Buscar el nombre en la lista y guardar después deja pasar dos altas simultáneas del mismo nombre, y las transacciones del puerto de persistencia solo leen documentos por su id.

## Opciones

1. **Un documento por nombre.** Su id sale del nombre normalizado. El alta lee ese documento y, si no existe, lo crea junto con el equipo en la misma transacción.
2. **El id del equipo sale de su nombre.** Evita la segunda colección, pero el id dejaría de ser estable si algún día se permite cambiar el nombre, y el inventario guarda ese id.

## Decisión

La opción 1. El id del equipo es un UUID que no depende del nombre. El id del documento del nombre es el SHA-256 en hexadecimal del nombre normalizado, porque un nombre puede llevar caracteres que Firestore no admite en un id, como «/».

## Consecuencias

- El alta escribe dos documentos en una transacción: el equipo y su nombre.
- Dos altas simultáneas con el mismo nombre dan un 201 y un 409 «Ya hay un equipo con ese nombre».
- Una operación futura que cambie el nombre o borre el equipo tendrá que cambiar también el documento del nombre.
