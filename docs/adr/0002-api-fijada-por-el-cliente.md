# 0002. La API sigue la que fijó el cliente para el inventario de IT

- **Estado:** Propuesto
- **Fecha:** 12/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación, y el cliente ha fijado la API exacta en el anexo de la petición (`intent.md`, sección «API fijada por el cliente»). Las convenciones del formato de la especificación ponen las rutas bajo `/api/<contexto>/` y los errores en RFC 9457 (`application/problem+json`).

## Opciones

1. **Copiar la API del cliente tal cual**: rutas como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`, errores como `{"error": "<mensaje>"}` en `application/json` y los mensajes carácter por carácter.
2. **Seguir las convenciones** y poner delante un adaptador para el inventario.

## Decisión

La opción 1. El cliente exige que la API sea exactamente la del anexo, y un adaptador duplicaría las rutas y los mensajes sin aportar nada.

## Consecuencias

- Los contratos no llevan el prefijo `/api/<contexto>/` ni errores RFC 9457.
- Las rutas `/api/equipos/{id}/…` de solicitud, entrega, préstamo, devolución e historial y `GET /api/equipos` son del contexto `prestamos`, porque escriben o leen sus datos. Solo `POST /api/equipos` es del contexto `equipos`.
- Cualquier cambio de estas rutas rompe el inventario: es un cambio de contrato incompatible, con su tarea y su ADR.
