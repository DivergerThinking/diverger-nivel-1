# 0001. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 18/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se conecta a la aplicación y el cliente ha fijado la API exacta: rutas, métodos, campos, códigos y mensajes de error. Las convenciones de la especificación ponen las rutas bajo `/api/<id>/` y los errores en RFC 9457 (`application/problem+json`), y con ellas el inventario dejaría de funcionar.

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`, y errores `{"error": "<mensaje>"}` en `application/json`.
2. **Seguir las convenciones y añadir una capa de traducción** para el inventario.

## Decisión

La opción 1: los contratos copian la API fijada por el cliente, por encima de las convenciones del prefijo de ruta y del formato de error. La opción 2 añade una capa que nadie pide y duplica cada operación.

## Consecuencias

- Las rutas de los dos contextos comparten el prefijo `/api/equipos`, y cada operación va al contexto dueño de sus datos.
- Los errores llevan el mensaje exacto del cliente, carácter a carácter.
- Cualquier cambio de esta API rompe el inventario: es un cambio de contrato incompatible, con su propio ADR.
