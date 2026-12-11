# 0003. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 11/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se va a conectar a la aplicación, y la petición fija la API exactamente: rutas, métodos, campos, códigos y errores como `{"error": "<mensaje>"}` con mensajes exactos (sección «API fijada por el cliente» de `intent.md`). Las convenciones de la especificación ponen las rutas bajo `/api/<id>/` y los errores en formato RFC 9457.

## Opciones

1. **Copiar la API del cliente tal cual en los contratos**, por encima de las convenciones.
2. **Seguir las convenciones** y ofrecer al inventario una capa de traducción.

## Decisión

La opción 1. Es lo que exige el cliente («la API tiene que ser exactamente esta») y evita el riesgo de que el inventario deje de funcionar si la API cambia. Una capa de traducción sería una pieza más sin que el problema la pida.

## Consecuencias

- Las rutas no llevan el prefijo `/api/<id>/`: son `/api/equipos…` y `/api/prestamos/vencidos`, tal como las escribe el cliente.
- Los errores son `application/json` con un objeto `{"error": "<mensaje>"}`, no `application/problem+json`, también 401 «Inicia sesión con Google.» y 403 «Solo IT puede hacer esto.».
- Cambiar cualquier ruta, campo, código o mensaje rompe el inventario: es un cambio incompatible y va con su ADR.
