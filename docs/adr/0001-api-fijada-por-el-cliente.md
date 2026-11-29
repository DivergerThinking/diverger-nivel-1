# 0001. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 29/11/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT, otro sistema, se va a conectar a la aplicación. El cliente fijó la API palabra por palabra en la petición: ocho operaciones con sus rutas, campos, códigos y mensajes de error. Las convenciones del formato de `spec/` piden otra cosa: rutas con el prefijo `/api/<id>/` del contexto y errores RFC 9457 (`application/problem+json`).

## Opciones

1. **Copiar la API del cliente tal cual.** Las rutas son las suyas (`/api/equipos`, `/api/equipos/{id}/solicitud`, `/api/prestamos/vencidos`…), sin prefijo de contexto, y los errores son `{"error": "<mensaje>"}` en `application/json`, con sus mensajes carácter a carácter.
2. **Seguir las convenciones y poner un adaptador delante.** Los contratos llevan el prefijo y los errores RFC 9457, y una capa traduce a la API del cliente.

## Decisión

La opción 1. El inventario depende de esa API exacta y el mayor riesgo que nombra el cliente es que deje de funcionar si la API cambia. Un adaptador añade una capa que el problema no pide y dos contratos que mantener iguales.

## Consecuencias

- Los contratos de `equipos` y `prestamos` no llevan el prefijo `/api/<id>/` ni errores RFC 9457.
- La ruta `/api/equipos` aparece en los dos contratos con métodos distintos: `POST` en `equipos` y `GET` en `prestamos` (ADR 0004).
- Cambiar una ruta, un campo, un código o un mensaje es un cambio incompatible: tarea propia, en serie y con ADR.
- Los tests de contrato comparan los mensajes de error carácter a carácter.
