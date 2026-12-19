# 0003. Un equipo tiene como mucho un préstamo activo

- **Estado:** Propuesto
- **Fecha:** 19/12/2026
- **Contexto delimitado:** prestamos

## Contexto

Un equipo no puede estar reservado o prestado dos veces a la vez. Si llegan a la vez dos solicitudes, o una solicitud y un préstamo en el mostrador, para el mismo equipo disponible, una sale bien y la otra recibe 409 «El equipo no está disponible». Comprobar el estado antes de escribir no basta con dos peticiones simultáneas.

## Opciones

1. **Documento del préstamo activo por equipo, en una transacción.** `prestamos_activos/<id del equipo>` guarda el id del préstamo activo. La solicitud y el préstamo en el mostrador lo leen en una transacción: si existe, 409; si no, crean el préstamo y ese documento. La entrega y la devolución lo leen y cambian en otra transacción.
2. **Transacción que recorre los préstamos del equipo.** Lee todos los préstamos del equipo y comprueba que ninguno está reservado o prestado. Más lecturas, y una consulta por campo que el puerto de persistencia no ofrece.

## Decisión

Opción 1, con `Almacen.transaccion` del puerto de persistencia: si otra transacción cambia el documento leído, la transacción se repite y entonces ve el equipo ocupado.

## Consecuencias

- El estado del equipo (disponible, reservado o prestado) sale de `prestamos_activos`: sin documento, disponible.
- La devolución borra el documento activo y marca el préstamo como devuelto en la misma transacción.
- Hay tests de peticiones simultáneas: dos solicitudes, y una solicitud con un préstamo en el mostrador.
