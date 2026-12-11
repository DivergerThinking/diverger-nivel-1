# 0001. Un equipo no se reserva ni se presta dos veces a la vez

- **Estado:** Propuesto
- **Fecha:** 11/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo disponible solo puede quedar reservado o prestado a una persona. Si llegan a la vez dos solicitudes, dos préstamos de mostrador o una de cada para el mismo equipo, una tiene que salir bien y la otra recibir 409 «El equipo no está disponible». No basta con comprobar el estado antes de escribir: las dos peticiones leerían «disponible» y las dos escribirían.

## Opciones

1. **Documento de ocupación por equipo dentro de una transacción.** La colección `prestamos_ocupaciones` tiene como mucho un documento por equipo, con el id del equipo y el préstamo activo. La solicitud y el préstamo de mostrador leen ese documento y, si no existe, lo crean junto con el préstamo en la misma transacción del puerto de persistencia (`Almacen.transaccion`).
2. **Transacción sobre todos los préstamos del equipo.** Leer en la transacción los préstamos del equipo y comprobar que ninguno está activo. El puerto no permite consultas dentro de una transacción, solo leer documentos por id, así que habría que mantener otra lista.

## Decisión

La opción 1. Se lee un solo documento por id, que es lo que el puerto ofrece dentro de una transacción, y Firestore repite la transacción si otra ha cambiado ese documento. La entrega y la devolución usan el mismo documento: la devolución lo borra.

## Consecuencias

- Toda escritura que cambia el estado de un equipo pasa por una transacción que lee primero `prestamos_ocupaciones/<equipoId>` y después escribe.
- Los tests de aceptación lanzan dos peticiones a la vez y comprueban que solo una sale bien.
- El estado de cada equipo que devuelve `GET /api/equipos` sale de este documento.
