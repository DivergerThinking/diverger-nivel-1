# 0001. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 16/12/2026
- **Contexto delimitado:** equipos y prestamos

## Contexto

El inventario de IT se conecta a la aplicación por la API y el cliente la ha fijado: rutas, campos, códigos y mensajes. Las convenciones de la especificación piden otra cosa: rutas bajo `/api/<id del contexto>/` y errores RFC 9457 en `application/problem+json`.

## Opciones

1. **Una sola API, la del cliente.** Los contratos la copian tal cual, también para las pantallas.
2. **Dos API.** Una con las convenciones para las pantallas y otra, la del cliente, que la traduce para el inventario.

## Decisión

La opción 1. Las ocho operaciones de la API del cliente están en los contratos con su ruta, su método, sus campos, sus códigos y sus mensajes, y los errores son `{"error": "<mensaje>"}` en `application/json`. El cliente pide que la API sea exactamente esa, y una segunda API sería más código que mantener con las mismas operaciones.

## Consecuencias

- La ruta no dice qué contexto la atiende: `POST /api/equipos` es de `equipos` y `GET /api/equipos` es de `prestamos` (ADR 0005). Cada operación está en un solo contrato.
- Los errores que el servidor web genera por su cuenta, como el de un cuerpo que no es JSON, también salen con el formato del cliente.
- Cambiar una ruta, un campo, un código o un mensaje rompe el inventario: es un cambio incompatible, con su propia tarea y su ADR.
