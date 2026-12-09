# 0003. La API sigue exactamente la fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación y el cliente fijó la API palabra por palabra en el anexo de la petición (sección «API fijada por el cliente» de `intent.md`). Las convenciones del formato de `spec/` ponen las rutas bajo `/api/<contexto>/` y los errores en RFC 9457.

## Opciones

1. **Copiar la API del cliente.** Rutas, métodos, campos, códigos y errores `{"error": "<mensaje>"}` en `application/json`, tal cual.
2. **Seguir las convenciones** y ofrecer una capa de traducción para el inventario.

## Decisión

Opción 1: el cliente exige que la API sea exactamente esa, y una capa de traducción sería una pieza más que mantener y probar. Las operaciones se reparten entre contextos según los datos que escriben, pero las rutas son las del cliente: `GET /api/equipos`, por ejemplo, la sirve `prestamos`, porque necesita el estado de cada equipo.

## Consecuencias

- Los contratos no usan el prefijo `/api/<contexto>/` ni `application/problem+json`.
- Cambiar una ruta o un mensaje rompe el inventario: es un cambio incompatible, con su tarea propia, en serie y con ADR.
