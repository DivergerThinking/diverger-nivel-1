# 0003. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 07/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se conecta a la aplicación y el cliente fijó la API exactamente: rutas, campos, códigos y errores `{"error": "<mensaje>"}`. Las convenciones del formato de la especificación usan rutas `/api/<contexto>/` y errores RFC 9457.

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas `/api/equipos/...` y `/api/prestamos/vencidos`, errores `{"error": "<mensaje>"}` en `application/json`, con los mensajes exactos.
2. **Seguir las convenciones y poner una capa de traducción** para el inventario.

## Decisión

La opción 1: el cliente exige que la API sea exactamente esa, y una capa de traducción sería una segunda API que mantener. Cada operación va al contexto que tiene sus datos: el alta, a `equipos`; la consulta de equipos con su estado y todas las operaciones de préstamo, a `prestamos`, que tiene el estado de cada equipo.

## Consecuencias

- Los contratos no usan el prefijo `/api/<contexto>/` ni RFC 9457.
- `GET /api/equipos` vive en `prestamos`, que lee los equipos a través del `index.ts` de `equipos` y les añade su estado.
- Cambiar una ruta o un mensaje rompe el inventario: es un cambio incompatible, con su tarea y su ADR.
