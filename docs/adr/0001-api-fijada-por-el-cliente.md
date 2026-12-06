# 0001. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 06/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación y el cliente ha fijado la API exacta en el anexo de la petición, copiado en `intent.md` («API fijada por el cliente»): rutas, métodos, campos, códigos y mensajes de error. Las convenciones del formato de `spec/` piden rutas bajo `/api/<id>/` y errores RFC 9457 (`application/problem+json`), que no coinciden con esa API.

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`, y errores `{"error": "<mensaje>"}` en `application/json` con los mensajes exactos.
2. **Seguir las convenciones del formato.** Rutas `/api/<contexto>/…` y errores RFC 9457, con una capa de traducción para el inventario.

## Decisión

Opción 1. El cliente dice que la API «tiene que ser exactamente esta» y uno de sus riesgos es que el inventario deje de funcionar si la API cambia. Una capa de traducción añadiría código sin valor y otro punto de fallo.

## Consecuencias

- Las rutas del contexto `prestamos` cuelgan de `/api/equipos/…` y de `/api/prestamos/…` tal como las fijó el cliente, aunque el prefijo no sea el del contexto.
- Todos los errores son `{"error": "<mensaje>"}` con el mensaje exacto del anexo.
- Cualquier cambio de estas rutas o mensajes es un cambio incompatible de contrato: tarea propia, en serie y con ADR.
