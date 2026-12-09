# Arquitectura · Préstamo de equipos de la oficina

## Resumen

La aplicación gestiona el préstamo de los equipos de la oficina. Se divide en dos contextos: `equipos`, el inventario que IT da de alta, y `prestamos`, que registra solicitudes, entregas, préstamos en el mostrador, devoluciones, vencidos e historial, y sirve la lista de equipos con su estado.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos[Préstamos] --> equipos[Equipos]
```

## Despliegue

Golden path de la constitución: un único servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en `web/equipos` y `web/prestamos`, inicio de sesión con Google y Firestore a través del puerto de persistencia.

## Piezas transversales

- **Inicio de sesión:** token de identidad de Google con el correo verificado y emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio. Sin token válido, 401 «Inicia sesión con Google.». Las cuentas de IT son las de la variable de entorno `CORREOS_IT`, separadas por comas, comparadas sin distinguir mayúsculas.
- **Persistencia:** Firestore mediante el puerto de persistencia; cada contexto escribe solo sus colecciones.
- **Fechas:** «hoy» es el día en Madrid (`Europe/Madrid`).
- Contratos primero: el contrato se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-prestamo-activo-por-equipo.md): transacción sobre el estado del equipo para que no se reserve ni se preste dos veces.
- [ADR 0002](../docs/adr/0002-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: sin prefijo `/api/<id>/` (rutas `/api/equipos/...` y `/api/prestamos/vencidos`) y errores `{"error": "<mensaje>"}` en `application/json` en lugar de RFC 9457.
- [ADR 0003](../docs/adr/0003-nombre-de-equipo-unico.md): unicidad del nombre del equipo con un documento por nombre normalizado.

## Supuestos

- [SUPUESTO] `GET /api/equipos` lo sirve el contexto `prestamos`, porque necesita el estado de préstamo de cada equipo; `equipos` solo da de alta y expone la lista de equipos por su `index.ts`.
- [SUPUESTO] Las pantallas de IT se muestran solo si `GET /api/prestamos/vencidos` responde, sin añadir rutas a la API del cliente.
- [SUPUESTO] El historial tiene una entrada por préstamo cuyo estado pasa de reservado a prestado y a devuelto.
- [SUPUESTO] Una reserva no vence hasta que se entrega: los vencidos solo incluyen equipos prestados.
- [SUPUESTO] La lista de equipos sin préstamo activo se muestra con estado disponible; no hay baja ni edición de equipos.
