# 0002. Cada equipo tiene una situación que se lee y se escribe en una transacción

- **Estado:** Propuesto
- **Fecha:** 16/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Comprobar que está disponible y escribir después no basta: dos peticiones simultáneas pueden ver el equipo disponible y las dos guardarían su préstamo. Las transacciones del puerto de persistencia (`lib/datos.ts`) leen documentos por su id, no hacen búsquedas, así que la comprobación tiene que caber en un documento de id conocido.

## Opciones

1. **Una situación por equipo, en una transacción.** Un documento por equipo, con el id del equipo, guarda su préstamo activo y el número del último préstamo. Cada cambio de estado lo lee y lo escribe en la misma transacción, junto con el préstamo del historial.
2. **Un documento que solo existe mientras hay préstamo activo.** Se crea si no existe y se borra con la devolución. También impide el doble préstamo, pero no deja dónde guardar el número del último préstamo, y el orden del historial dependería del reloj.
3. **Buscar en el historial si hay un préstamo activo.** El puerto no permite búsquedas dentro de una transacción, así que no protege de dos peticiones a la vez.

## Decisión

La opción 1. Si otra petición cambia la situación antes de terminar, la transacción se repite, ve el equipo ocupado y responde 409 «El equipo no está disponible». El número del último préstamo da un orden exacto al historial, aunque dos préstamos del mismo equipo se creen en el mismo milisegundo.

## Consecuencias

- Solicitar, prestar, entregar y devolver pasan todas por la misma transacción; ninguna escribe la situación fuera de ella.
- Dentro de la transacción van primero las lecturas y después las escrituras, como exige Firestore.
- Que el equipo existe se comprueba antes, fuera de la transacción: los equipos no se borran ni cambian de nombre, y una transacción no puede cruzar contextos.
- Los tests lanzan dos peticiones a la vez contra el almacén en memoria. La prueba con Firestore se hace en staging.
