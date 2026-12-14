# 0002. Un equipo tiene como mucho una reserva o un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 14/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez, ni siquiera si llegan a la vez dos solicitudes o una solicitud y un préstamo en el mostrador: una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado y escribir después no basta, porque las dos peticiones pueden leer «disponible» antes de que escriba ninguna.

## Opciones

1. **Documento del préstamo activo con el id del equipo.** La colección `prestamosActivos` tiene como mucho un documento por equipo, con el id del equipo; solicitar o prestar lo crea solo si no existe, en una transacción de Firestore que también añade la entrada del historial.
2. **Transacción que lee y escribe un campo de estado.** Un documento de estado por equipo con un campo `estado` que la transacción lee y cambia.

## Decisión

Opción 1: la creación condicional de un documento con id fijo hace imposible el doble préstamo aunque la lógica de la transacción tenga un fallo, y entregar o devolver es actualizar o borrar ese mismo documento.

## Consecuencias

El estado `disponible` es la ausencia de documento en `prestamosActivos`. Los tests de aceptación lanzan dos peticiones simultáneas y comprueban que una recibe 201 y la otra 409.
