# Arquitectura · Préstamo de equipos de la oficina

## Resumen

La aplicación permite a los empleados ver los equipos de la oficina y pedir uno libre, y a IT darlos de alta, entregarlos, prestarlos en el mostrador, apuntar las devoluciones, ver los vencidos y consultar el historial. El inventario de IT se conecta a la misma API. Se divide en dos contextos: `equipos`, que mantiene qué equipos existen, y `prestamos`, que lleva el estado de cada equipo y su historial.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos -->|existe el equipo, id y nombre| equipos
```

## Despliegue

El golden path de la constitución: un único servicio de Cloud Run en Node.js con TypeScript y React, con un módulo por contexto (`src/equipos`, `src/prestamos`) y sus pantallas en `web/equipos` y `web/prestamos`, inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión.** Todas las rutas exigen el token de identidad de Google con el correo verificado, emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio; sin él responden 401 `{"error": "Inicia sesión con Google."}`. La persona de cada operación es el correo del token.
- **Cuentas de IT.** Son los correos de la variable de entorno `CORREOS_IT`, separados por comas, que se fija en la configuración del despliegue y no en el código; se comparan sin distinguir mayúsculas. Las operaciones de IT responden 403 `{"error": "Solo IT puede hacer esto."}` a cualquier otra cuenta.
- **Persistencia.** Cada contexto escribe solo en sus colecciones de Firestore, a través de `lib/datos.ts`; no hay transacciones que crucen contextos.
- **Fechas.** «Hoy» es el día en Madrid, calculado con un reloj que el código recibe, para que los tests lo fijen.
- **Contratos primero.** El contrato de cada contexto se escribe y se aprueba antes que su código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: sin el prefijo `/api/<contexto>/` (las rutas son las del cliente, como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`) y con errores `{"error": "<mensaje>"}` en `application/json` en lugar de RFC 9457.
- [ADR 0002](../docs/adr/0002-un-prestamo-activo-por-equipo.md): un equipo tiene como mucho un préstamo activo, garantizado con un documento por equipo que solo se crea si no existe.
- [ADR 0003](../docs/adr/0003-el-listado-de-equipos-en-prestamos.md): el listado de equipos con su estado lo sirve `prestamos`.
- [ADR 0004](../docs/adr/0004-nombre-de-equipo-unico.md): el nombre de un equipo no se repite, garantizado con un documento por nombre normalizado.

No hay decisiones pendientes.

## Supuestos

- [SUPUESTO] La aplicación tiene pantallas web para empleados e IT además de la API.
- [SUPUESTO] Una reserva que IT no entrega sigue reservada hasta la entrega; no hay operación para liberarla, porque la API fijada no la incluye.
- [SUPUESTO] El historial guarda una entrada por préstamo que cambia de estado (`reservado`, `prestado`, `devuelto`); dos entradas con la misma fecha se ordenan por el momento en que se registraron.
- [SUPUESTO] Los vencidos con la misma fecha de devolución se ordenan por el momento en que se registró el préstamo.
- [SUPUESTO] Un préstamo cuya fecha de devolución es hoy no está vencido.
- [SUPUESTO] El id de un equipo lo genera la aplicación al darlo de alta.
- [SUPUESTO] Las pantallas de IT saben si mostrarse llamando a `GET /api/prestamos/vencidos`, que responde 403 a quien no es de IT, sin añadir ninguna ruta a la API fijada.
