# 0003. Los contratos siguen la API fijada por el cliente

- **Estado:** Propuesto
- **Fecha:** 09/12/2026
- **Contexto delimitado:** equipos, prestamos

## Contexto

El inventario de IT se conecta a la aplicación y la petición dice que la API «tiene que ser exactamente esta». Las convenciones del formato de la especificación ponen las rutas bajo `/api/<contexto>/` y los errores en RFC 9457 (`application/problem+json`).

## Opciones

1. **Seguir la API del cliente.** Rutas, campos, códigos y errores `{"error": "<mensaje>"}` en `application/json` exactamente como los fija el anexo, aunque las rutas de un contexto no lleven su nombre.
2. **Seguir las convenciones y poner un adaptador delante.** Contratos con las convenciones y una capa que traduce a la API del cliente.

## Decisión

Opción 1. El cliente fijó la API para que el inventario no deje de funcionar; un adaptador sería una capa más que el problema no pide.

## Consecuencias

- Las operaciones del contexto `prestamos` viven bajo `/api/equipos/...` y `/api/prestamos/vencidos`, y las de `equipos` bajo `/api/equipos`.
- Todos los errores son `{"error": "<mensaje>"}` con el mensaje exacto del anexo.
- Un cambio de esta API rompe el inventario: es un cambio de contrato incompatible, con su tarea y su ADR.
