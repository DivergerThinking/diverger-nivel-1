# 0001. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 19/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación y el cliente ha fijado la API exacta: rutas, métodos, campos, códigos y mensajes de error. El formato de la especificación propone por convención rutas bajo `/api/<contexto>/` y errores RFC 9457 (`application/problem+json`).

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas como `/api/equipos/{id}/solicitud` y errores `{"error": "<mensaje>"}` en `application/json`, con los mensajes exactos.
2. **Seguir las convenciones del formato.** Rutas con el prefijo del contexto y errores RFC 9457, y un adaptador para el inventario.

## Decisión

Opción 1. El cliente exige que la API sea exactamente esa y uno de sus riesgos es que el inventario deje de funcionar si la API cambia. Un adaptador sería una segunda API que mantener.

## Consecuencias

- Los contratos no usan el prefijo `/api/<contexto>/` ni RFC 9457: usan las rutas del cliente y el esquema `Error` con la propiedad `error`.
- La operación «Ver los equipos» (`GET /api/equipos`) y las de préstamo cuelgan de `/api/equipos/...` aunque las sirva el contexto `prestamos`.
- Cualquier cambio de esas rutas o mensajes es un cambio incompatible para el inventario y lleva su propio ADR.
