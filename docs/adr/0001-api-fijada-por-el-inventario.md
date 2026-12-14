# 0001. La API sigue la que fija el inventario de IT

- **Estado:** Propuesto
- **Fecha:** 14/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación, y el cliente ha fijado la API exacta: rutas, métodos, campos, códigos y mensajes de error. Las convenciones de la especificación ponen las rutas bajo `/api/<contexto>/` y los errores en formato RFC 9457 (`application/problem+json`).

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas como `/api/equipos/{id}/solicitud` y errores `{"error": "<mensaje>"}` en `application/json`, con los mensajes carácter a carácter.
2. **Seguir las convenciones.** Rutas con prefijo de contexto y errores RFC 9457, con una capa de traducción para el inventario.

## Decisión

Opción 1: el inventario espera exactamente esa API y uno de los riesgos del cliente es que deje de funcionar si la API cambia. Una capa de traducción añade una pieza más sin que el problema la pida.

## Consecuencias

Los contratos no usan el prefijo `/api/<contexto>/` ni RFC 9457. Rutas de un contexto, como `/api/equipos`, las sirve otro (`prestamos`), porque el estado del equipo es de los préstamos. Cualquier cambio en esas rutas es un cambio de contrato incompatible.
