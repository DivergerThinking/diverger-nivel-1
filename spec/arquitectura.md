# Arquitectura · Préstamo de equipos de la oficina

## Resumen

La aplicación gestiona el préstamo de los equipos de la oficina. Se divide en dos contextos: **equipos**, que mantiene el inventario (alta con nombre único), y **prestamos**, que registra solicitudes, entregas, préstamos en el mostrador y devoluciones, y responde la lista de equipos con su estado, los vencidos y el historial. `prestamos` depende de `equipos`.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos --> equipos
```

## Despliegue

Golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`) y sus pantallas en `web/equipos` y `web/prestamos`, inicio de sesión con Google y Firestore a través del puerto de persistencia.

## Piezas transversales

- **Inicio de sesión:** token de identidad de Google con el correo verificado y emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio. Las cuentas de IT se leen de la variable `CORREOS_IT` de la configuración del despliegue.
- **Persistencia:** cada contexto escribe solo en sus colecciones; no hay transacciones que crucen contextos.
- **Contratos primero:** el contrato se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-equipo-nunca-se-reserva-ni-se-presta-dos-veces.md): una transacción de Firestore sobre la situación de cada equipo garantiza que nunca se reserva ni se presta dos veces.
- [ADR 0002](../docs/adr/0002-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: sin el prefijo `/api/<contexto>/` (las rutas son `/api/equipos…` y `/api/prestamos/vencidos`) y con errores `{"error": "<mensaje>"}` en `application/json` en lugar de RFC 9457. `GET /api/equipos` es de `prestamos` y `POST /api/equipos` de `equipos`.

## Supuestos

- [SUPUESTO] La reserva no caduca: solo cambia cuando IT la entrega, porque la API del cliente no tiene operación para liberarla.
- [SUPUESTO] Un equipo sin documento de situación está disponible.
- [SUPUESTO] Los `id` de los equipos los genera la aplicación al darlos de alta.
- [SUPUESTO] El estado de préstamo de cada equipo vive en `prestamos`, y por eso la lista de equipos (`GET /api/equipos`) es de ese contexto.
