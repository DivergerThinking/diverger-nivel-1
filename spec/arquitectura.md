# Arquitectura: Préstamo de equipos de la oficina

## Resumen

La aplicación gestiona el préstamo de los equipos de la oficina. Se divide en dos contextos: «Equipos», que mantiene el inventario (IT da de alta los equipos), y «Préstamos», que registra solicitudes, entregas, préstamos en el mostrador y devoluciones, y da el estado de cada equipo, los vencidos y el historial. El inventario de IT usa la misma API con una cuenta de servicio.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos[Préstamos] -->|listarEquipos, obtenerEquipo| equipos[Equipos]
```

## Despliegue

El golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en React (`web/equipos`, `web/prestamos`), inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** la comprobación común de la plantilla valida el token de identidad de Google en todas las rutas y responde 401 «Inicia sesión con Google.» sin un token válido. La persona de cada operación es el correo del token.
- **Cuentas de IT:** los correos de la variable de entorno `CORREOS_IT`, separados por comas y comparados sin distinguir mayúsculas. Las operaciones de IT responden 403 «Solo IT puede hacer esto.» a cualquier otra cuenta.
- **Persistencia:** cada contexto escribe solo en sus colecciones, con las transacciones del puerto de persistencia; no hay transacciones que crucen contextos.
- **Contratos primero:** cada contrato se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md`, en lugar de las convenciones del formato: no llevan el prefijo `/api/<id>/` (las rutas son `/api/equipos…` y `/api/prestamos/vencidos`) y los errores son `{"error": "<mensaje>"}` en `application/json`, no RFC 9457.
- [ADR 0002](../docs/adr/0002-una-reserva-o-prestamo-activo-por-equipo.md): una reserva o préstamo activo por equipo, garantizado con una transacción sobre su estado.
- [ADR 0003](../docs/adr/0003-nombre-de-equipo-unico.md): nombre de equipo único con un documento por nombre normalizado.
- Decisiones pendientes: ninguna.

## Supuestos

- [SUPUESTO] `GET /api/equipos` está en el contexto «Préstamos», que compone el nombre de cada equipo (de «Equipos») con su estado: así «Equipos» no depende de «Préstamos» y no hay ciclo.
- [SUPUESTO] La lista de equipos va ordenada por nombre; la API fijada no dice el orden.
- [SUPUESTO] En el historial, un préstamo en el mostrador y una solicitud entregada aparecen como una sola entrada que cambia de estado (`reservado` → `prestado` → `devuelto`).
- [SUPUESTO] `POST /api/equipos/{id}/prestamo` no valida el formato del correo de `persona` más allá de que no esté vacío; la API fijada solo da el error de que falte.
- [SUPUESTO] Las pantallas de IT se enseñan solo si `GET /api/prestamos/vencidos` responde, que es la única lectura exclusiva de IT de la API fijada.
