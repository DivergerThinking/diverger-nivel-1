# Arquitectura: préstamo de equipos de la oficina

## Resumen

La aplicación gestiona el préstamo de los equipos de la oficina. Se divide en dos contextos: «Equipos», que mantiene el inventario (alta de equipos) y aplica el acceso con Google y las operaciones de IT, y «Préstamos», que registra solicitudes, entregas, préstamos en el mostrador y devoluciones, y sirve el estado de los equipos, los vencidos y el historial.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos[Préstamos] -->|listarEquipos, obtenerEquipo| equipos[Equipos]
  inventario[Inventario de IT] -->|API HTTP| prestamos
  inventario -->|API HTTP| equipos
```

## Despliegue

Golden path de la constitución: un servicio de Cloud Run con Node.js y TypeScript, un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en React (`web/equipos`, `web/prestamos`) con el sistema de diseño de la plantilla, inicio de sesión con Google y Firestore a través del puerto de persistencia.

## Piezas transversales

- **Inicio de sesión:** token de identidad de Google con el correo verificado, emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio. Las cuentas de IT son las de la variable de entorno `CORREOS_IT`, fijada en el despliegue.
- **Persistencia:** Firestore, cada contexto en sus colecciones y sin transacciones entre contextos.
- **Contratos primero:** cada contrato se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-api-fijada-por-el-inventario.md): los contratos siguen la API fijada por el cliente en `intent.md`, en lugar de las convenciones del formato: sin el prefijo `/api/<contexto>/` en las rutas y con errores `{"error": "<mensaje>"}` en `application/json` en vez de RFC 9457.
- [ADR 0002](../docs/adr/0002-un-prestamo-activo-por-equipo.md): un equipo tiene como mucho una reserva o un préstamo activo, con un documento por equipo creado solo si no existe.
- [ADR 0003](../docs/adr/0003-nombre-de-equipo-unico.md): el nombre de un equipo es único, con un documento por nombre normalizado.
- [ADR 0004](../docs/adr/0004-estado-del-equipo-en-prestamos.md): el estado del equipo y `GET /api/equipos` los sirve «Préstamos».

No hay decisiones pendientes.

## Supuestos

- [SUPUESTO] El formato del `id` de un equipo es el id de documento que genera Firestore; el cliente no lo fija.
- [SUPUESTO] El inicio de sesión y las operaciones de IT van en el contexto «Equipos», el primero que se construye, y «Préstamos» usa la misma comprobación.
- [SUPUESTO] Las pantallas de IT saben si la cuenta es de IT llamando a `GET /api/prestamos/vencidos`, sin añadir rutas a la API fijada.
- [SUPUESTO] Cuando un error no dice qué tiene prioridad, se comprueba primero la sesión (401), luego el rol (403), luego la existencia del equipo (404) y por último los datos (400) y el estado (409).
