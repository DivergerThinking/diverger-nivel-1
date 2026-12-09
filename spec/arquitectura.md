# Arquitectura: Préstamo de equipos de la oficina

## Resumen

La aplicación gestiona el préstamo de equipos de la oficina. Se divide en dos contextos: **equipos**, que mantiene el catálogo (alta con nombre único), y **prestamos**, que lleva el estado de cada equipo (solicitud, entrega, préstamo en el mostrador, devolución), los vencidos y el historial, y sirve la lista de equipos con su estado. El inventario de IT usa la misma API que las pantallas.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos -->|listarEquipos, obtenerEquipo| equipos
```

## Despliegue

El golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en React (`web/equipos`, `web/prestamos`) con el sistema de diseño del golden path, inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** toda ruta exige el token de identidad de Google con el correo verificado, emitido para el cliente OAuth de la aplicación; sin él, 401 «Inicia sesión con Google.». La persona de cada operación es el correo del token.
- **Rol de IT:** las cuentas de IT se leen de la variable de entorno `CORREOS_IT` (correos separados por comas, comparados sin distinguir mayúsculas), fijada en el despliegue. Las operaciones de IT responden 403 «Solo IT puede hacer esto.» a cualquier otra cuenta.
- **Persistencia:** cada contexto escribe solo en sus colecciones, siempre a través de `lib/datos.ts`; no hay transacciones entre contextos.
- **Fechas:** «hoy» es el día en la zona horaria de Madrid, tomado de un reloj que el código recibe para poder fijarlo en los tests.
- **Contratos primero:** el contrato de cada contexto se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-equipo-no-se-reserva-ni-presta-dos-veces.md): una transacción sobre el estado de préstamo de cada equipo garantiza que no se reserve ni se preste dos veces.
- [ADR 0002](../docs/adr/0002-nombre-de-equipo-unico.md): índice de nombres normalizados para que el nombre de un equipo sea único.
- [ADR 0003](../docs/adr/0003-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: las rutas no llevan el prefijo `/api/<contexto>/` (las de `prestamos` van bajo `/api/equipos/...` y `/api/prestamos/vencidos`) y los errores son `{"error": "<mensaje>"}` en `application/json`, no RFC 9457.

No hay decisiones pendientes.

## Supuestos

- [SUPUESTO] La lista de equipos (`GET /api/equipos`) está en el contexto `prestamos`, porque el estado de cada equipo es suyo; así `equipos` no depende de `prestamos` y no hay ciclo.
- [SUPUESTO] El nombre de un equipo se guarda sin los espacios del principio y del final.
- [SUPUESTO] Un cuerpo JSON mal formado se trata como datos ausentes y recibe el 400 de falta de datos de su operación.
- [SUPUESTO] La persona de un préstamo en el mostrador no se valida como cuenta de la empresa.
- [SUPUESTO] Una fecha con formato distinto de `AAAA-MM-DD` recibe «La fecha de devolución no es válida».
- [SUPUESTO] Una reserva no caduca: el equipo sigue reservado hasta que IT lo entrega.
- [SUPUESTO] La lista de equipos se devuelve ordenada por nombre.
