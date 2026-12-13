# 0001. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 13/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se conecta a la aplicación, y el cliente fijó la API exacta en `intent.md` («API fijada por el cliente»): rutas, métodos, campos, códigos y mensajes de error. Las convenciones del formato de `spec/` piden rutas bajo `/api/<id>/` y errores RFC 9457.

## Opciones

1. **Copiar la API del cliente tal cual.** Rutas como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`, y errores `{"error": "<mensaje>"}` en `application/json` con los mensajes exactos.
2. **Seguir las convenciones.** Rutas bajo `/api/<contexto>/` y errores `application/problem+json`, con una capa de traducción para el inventario.

## Decisión

Opción 1: el inventario dejaría de funcionar si la API cambia, que es uno de los riesgos del cliente. Cada operación va al contexto dueño de sus datos; solo las rutas, los campos, los códigos y los errores son del cliente.

## Consecuencias

Los contratos no llevan el prefijo `/api/<id>/` ni errores RFC 9457. Cualquier cambio en estas rutas o mensajes es un cambio de contrato incompatible con el inventario.
