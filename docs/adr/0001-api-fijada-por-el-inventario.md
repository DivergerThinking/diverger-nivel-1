# 0001. La API sigue la que fija el inventario de IT

- **Estado:** Propuesto
- **Fecha:** 26/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación y el cliente ha fijado su API palabra por palabra en `intent.md` (sección «API fijada por el cliente»). Las convenciones del formato de la especificación ponen las rutas bajo `/api/<contexto>/` y los errores en RFC 9457 (`application/problem+json`).

## Opciones

1. **Seguir la API del cliente.** Rutas, métodos, campos, códigos y errores `{"error": "<mensaje>"}` en `application/json`, con sus mensajes carácter a carácter.
2. **Seguir las convenciones del formato** y ofrecer al inventario una capa de traducción.

## Decisión

Opción 1. El inventario dejaría de funcionar si la API cambia, que es uno de los riesgos de la petición; una capa de traducción duplicaría cada operación sin aportar nada. Las rutas no llevan el prefijo `/api/<contexto>/` y los errores son `{"error": "<mensaje>"}` en `application/json`.

Las operaciones se reparten por los datos que escriben: `equipos` da de alta los equipos (`POST /api/equipos`) y `prestamos` guarda el estado de cada equipo y sus préstamos, por lo que también sirve la lista de equipos con su estado (`GET /api/equipos`) y el resto de rutas.

## Consecuencias

- Los contratos de `equipos` y `prestamos` comparten la ruta `/api/equipos` con métodos distintos.
- Cualquier cambio en estas rutas rompe el inventario: es un cambio de contrato incompatible, una tarea propia, en serie y con ADR.
