# 0002. Los contratos siguen la API fijada por el inventario de IT

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se conecta a la aplicación y la petición fija la API exactamente: rutas, cuerpos, códigos y mensajes de error. Las convenciones del formato de `spec/` ponen las rutas bajo `/api/<id>/` y los errores en RFC 9457 (`application/problem+json`).

## Opciones

1. **Seguir la API del cliente al pie de la letra.** Rutas como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`, errores `{"error": "<mensaje>"}` en `application/json`.
2. **Seguir las convenciones y ofrecer una capa de traducción para el inventario.** Dos API que mantener.

## Decisión

Opción 1. El inventario deja de funcionar si la API cambia, que es uno de los riesgos de la petición; una sola API evita mantener dos.

## Consecuencias

- Los contratos no usan el prefijo `/api/<id>/` ni RFC 9457: usan las rutas y el cuerpo de error del cliente.
- La ruta `GET /api/equipos` la sirve el contexto `prestamos`, porque necesita el estado de préstamo de cada equipo; `POST /api/equipos` la sirve `equipos`.
- Cualquier cambio de la API es un cambio de contrato incompatible para el inventario.
