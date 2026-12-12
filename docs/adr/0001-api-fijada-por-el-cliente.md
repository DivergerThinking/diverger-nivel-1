# 0001. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 12/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación y el cliente ha fijado su API palabra por palabra en el anexo de la petición: rutas, métodos, campos, códigos y mensajes de error. Las convenciones del formato de la especificación usan rutas bajo `/api/<contexto>/` y errores RFC 9457 (`application/problem+json`), que no coinciden con esa API.

## Opciones

1. **Seguir la API del cliente.** Rutas como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`, y errores `{"error": "<mensaje>"}` en `application/json`, con los mensajes exactos.
2. **Seguir las convenciones del formato.** Rutas bajo `/api/<contexto>/` y errores RFC 9457, con una capa de traducción para el inventario.

## Decisión

Opción 1. El inventario depende de que la API sea exactamente la del anexo, y una capa de traducción añadiría una pieza que mantener sin aportar nada a la aplicación.

## Consecuencias

- Los contratos de `equipos` y `prestamos` copian las rutas, campos, códigos y mensajes del anexo, aunque algunas rutas de `prestamos` empiecen por `/api/equipos/`.
- Las cuentas de IT se leen de la variable de entorno `CORREOS_IT`, sin distinguir mayúsculas, como fija el anexo.
- Cambiar una ruta o un mensaje rompe el inventario: es un cambio de contrato incompatible, con su tarea y su ADR.
