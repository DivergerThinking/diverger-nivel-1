# Arquitectura

## Resumen

La aplicación gestiona el préstamo de equipos de la oficina. Se divide en dos contextos: `equipos`, el inventario (alta de equipos con nombre único), y `prestamos`, el estado de cada equipo, las solicitudes, entregas, préstamos en el mostrador, devoluciones, vencidos e historial. `prestamos` consulta `equipos` para saber qué equipos existen y cómo se llaman.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos -- listarEquipos, obtenerEquipo --> equipos
```

## Despliegue

Golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`) y sus pantallas en `web/equipos` y `web/prestamos`, inicio de sesión con Google y Firestore a través del puerto de persistencia de la plantilla. Las cuentas de IT llegan en la variable de entorno `CORREOS_IT`, fijada en el despliegue.

## Piezas transversales

- **Inicio de sesión:** cada petición lleva un token de identidad de Google con el correo verificado y emitido para el cliente OAuth de la aplicación (`GOOGLE_CLIENT_ID`). La persona de cada operación es el correo del token. Una cuenta es de IT si su correo está en `CORREOS_IT`, sin distinguir mayúsculas.
- **Persistencia:** cada contexto escribe solo en sus colecciones, sin transacciones que crucen contextos.
- **Fechas:** «hoy» es el día en Madrid (zona `Europe/Madrid`), calculado con un reloj que el código recibe para que los tests lo fijen.
- **Contratos primero:** el contrato se escribe y se aprueba antes que el código. Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo, con un documento cuyo id es el del equipo.
- [ADR 0002](../docs/adr/0002-nombre-de-equipo-unico.md): nombre de equipo único con un documento por nombre normalizado.
- [ADR 0003](../docs/adr/0003-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: sin el prefijo `/api/<contexto>/` (las rutas son las del cliente) y con errores `{"error": "<mensaje>"}` en `application/json` en lugar de RFC 9457.

Decisiones pendientes: ninguna.

## Supuestos

- [SUPUESTO] La lista de equipos (`GET /api/equipos`) es del contexto `prestamos`, porque muestra el estado, la persona y la fecha de devolución, que son datos de préstamos; el alta es de `equipos`.
- [SUPUESTO] Además de la API hay una interfaz web para empleados e IT, con las pantallas de cada contexto.
- [SUPUESTO] La solicitud, la entrega y la devolución actualizan la misma entrada del historial (reservado, prestado, devuelto).
- [SUPUESTO] Una reserva no caduca y una persona puede tener varios equipos a la vez, sin límite de días.
- [SUPUESTO] En el préstamo en el mostrador solo se comprueba que la persona venga informada, no que sea un correo válido.
