# 0002. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 11/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación y el cliente ha fijado la API exactamente (anexo de la petición, copiado en `intent.md`): rutas como `/api/equipos/{id}/solicitud` o `/api/prestamos/vencidos` y errores como `{"error": "<mensaje>"}`. Las convenciones del formato de la especificación piden rutas bajo `/api/<contexto>/` y errores RFC 9457.

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas, campos, códigos y mensajes exactos; cada operación va al contexto dueño de sus datos.
2. **Seguir las convenciones y traducir.** Rutas `/api/<contexto>/…` y errores RFC 9457, con una capa que adapte la API del cliente.

## Decisión

Opción 1. La API del cliente manda sobre las convenciones de prefijo de ruta y formato de error: los errores son `application/json` con la propiedad `error`. La ruta `GET /api/equipos` es del contexto `prestamos`, porque necesita el estado de préstamo de cada equipo, y `POST /api/equipos` es del contexto `equipos`.

## Consecuencias

- Ningún contrato añade prefijos ni renombra campos; un cambio de esa API rompe el inventario y es una tarea propia, en serie y con ADR.
- Las pruebas de contrato comparan cada ruta con la tabla del anexo.
- La opción 2 añadiría una capa sin necesidad.
