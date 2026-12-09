# 0003. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se conecta a la aplicación y la petición dice que la API tiene que ser exactamente la de su anexo (`intent.md`, «API fijada por el cliente»). Sus rutas no siguen el prefijo `/api/<contexto>/` y sus errores son `{"error": "<mensaje>"}` en `application/json`, no RFC 9457.

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas, campos, códigos y mensajes del anexo, carácter a carácter, por encima de las convenciones del formato.
2. **Seguir las convenciones y añadir una capa de traducción** para el inventario.

## Decisión

Opción 1: el cliente pide exactamente esa API y teme que el inventario deje de funcionar si cambia. Una capa de traducción sería un segundo contrato que mantener.

Como la lista de equipos (`GET /api/equipos`) muestra el estado, la persona y la fecha de devolución, que son datos de préstamos, esa operación es del contexto `prestamos`, que consulta `equipos` para los nombres. El alta (`POST /api/equipos`) es de `equipos`.

## Consecuencias

- Las rutas se reparten entre `equipos` y `prestamos` aunque compartan el prefijo `/api/equipos`.
- Todos los errores usan el esquema `Error` con la propiedad `error` obligatoria.
- Cualquier cambio de estas rutas o mensajes es incompatible para el inventario y necesita su propio ADR.
