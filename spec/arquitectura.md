# Arquitectura · Préstamo de equipos de la oficina

## Resumen

La aplicación sustituye la hoja de cálculo y los correos a IT para prestar los equipos de la oficina. Los empleados ven los equipos y su estado y piden uno libre; IT da de alta equipos, entrega, presta en el mostrador, apunta devoluciones y consulta los vencidos y el historial. El inventario de IT se conecta a la misma API con una cuenta de servicio.

Se divide en dos contextos:

- **equipos**: qué equipos existen; IT los da de alta con nombre único.
- **prestamos**: lo que pasa con cada equipo (solicitudes, entregas, préstamos de mostrador, devoluciones), su estado, los vencidos y el historial. Depende de `equipos`.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos -- listarEquipos, obtenerEquipo --> equipos
```

## Despliegue

El golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`) y sus pantallas (`web/equipos`, `web/prestamos`), inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`. La lista de cuentas de IT es la variable de entorno `CORREOS_IT` de la configuración del despliegue.

## Piezas transversales

- **Inicio de sesión.** Todas las rutas exigen un token de identidad de Google con el correo verificado y emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio; sin él, 401 `{"error": "Inicia sesión con Google."}`. La persona de cada operación es el correo del token.
- **Rol de IT.** Una cuenta es de IT si su correo está en `CORREOS_IT` (correos separados por comas, sin distinguir mayúsculas). Las operaciones solo de IT responden 403 `{"error": "Solo IT puede hacer esto."}` a cualquier otra.
- **Persistencia.** Cada contexto escribe solo en sus colecciones, con su id delante (`equipos_…`, `prestamos_…`), y no hay transacciones que crucen contextos.
- **Fechas.** «Hoy» es el día en Madrid (`Europe/Madrid`).
- **Contratos primero.** El contrato de cada contexto se escribe y se aprueba antes que el código. Un cambio de contrato es una tarea propia y en serie. Además, como dice la constitución, cambiarlo de forma incompatible lleva su ADR.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-equipo-ocupado-una-sola-vez.md): un equipo no se reserva ni se presta dos veces, con un documento de ocupación por equipo en una transacción.
- [ADR 0002](../docs/adr/0002-nombre-de-equipo-unico.md): el nombre de un equipo es único, con un documento por nombre normalizado en una transacción.
- [ADR 0003](../docs/adr/0003-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato. Sustituye dos convenciones: el prefijo de ruta `/api/<id>/` (las rutas son `/api/equipos…` y `/api/prestamos/vencidos`, tal como las escribe el cliente) y el formato de error RFC 9457 (los errores son `application/json` con `{"error": "<mensaje>"}`).
- [ADR 0004](../docs/adr/0004-estado-de-los-equipos-en-prestamos.md): la lista de equipos con su estado está en `prestamos`, para que no haya un ciclo entre contextos.

No hay decisiones pendientes.

## Supuestos

- [SUPUESTO] La aplicación tiene pantallas para empleados e IT además de la API.
- [SUPUESTO] Una reserva que IT no entrega sigue reservada; no hay operación para cancelarla, porque la API fijada no la incluye.
- [SUPUESTO] En el préstamo de mostrador solo se comprueba que llegue la persona; no se valida su formato de correo.
- [SUPUESTO] El historial ordena los préstamos por el momento en que se crearon (`creado`); el préstamo en curso sale como `reservado` o `prestado` y los cerrados como `devuelto`.
- [SUPUESTO] Un equipo reservado no aparece entre los vencidos: los vencidos son solo préstamos en estado `prestado`.
- [SUPUESTO] El id de un equipo es un texto opaco que genera la aplicación.
- [SUPUESTO] El nombre se guarda sin los espacios del principio y del final.
- [SUPUESTO] Las pantallas de IT saben si mostrarse llamando a `prestamos.listarVencidos`, que responde 403 a quien no es de IT.
