# 0003. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 06/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se conecta a la aplicación y el cliente ha fijado la API exacta en el anexo de la petición: rutas, cuerpos, códigos y mensajes de error. Las convenciones del formato de la especificación ponen las rutas bajo `/api/<contexto>/` y los errores en `application/problem+json` (RFC 9457).

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`, y errores `{"error": "<mensaje>"}` en `application/json`, aunque dos rutas de `/api/equipos/...` sean del contexto `prestamos`.
2. **Seguir las convenciones y añadir una capa de traducción** para el inventario.

## Decisión

Opción 1. El riesgo que más preocupa al cliente es que el inventario deje de funcionar si la API cambia; una capa de traducción duplica la API y añade otro punto donde puede romperse.

## Consecuencias

- Los contratos de `equipos` y `prestamos` no llevan el prefijo `/api/<contexto>/` en todas sus rutas y usan el cuerpo de error del cliente.
- Cada operación va al contexto dueño de sus datos: el alta, a `equipos`; la lista de equipos con su estado, las solicitudes, entregas, préstamos, devoluciones, vencidos e historial, a `prestamos`.
- Cambiar una ruta o un mensaje es un cambio incompatible para el inventario: tarea propia, en serie y con ADR.
