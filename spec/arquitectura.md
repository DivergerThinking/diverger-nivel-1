# Arquitectura: Préstamo de equipos de la oficina

## Resumen

La aplicación permite a los empleados ver los equipos de la oficina y pedir uno disponible, y a IT darlos de alta, entregarlos, prestarlos en el mostrador, apuntar sus devoluciones, ver los préstamos vencidos y consultar el historial de cada equipo. El inventario de IT usa la misma API con una cuenta de servicio.

Se divide en dos contextos:

- **equipos**: el inventario; qué equipos existen y cómo se llaman.
- **prestamos**: lo que pasa con cada equipo a lo largo del tiempo, su estado actual, los vencidos y el historial. Consume `equipos`.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos -- listarEquipos, obtenerEquipo --> equipos
```

## Despliegue

El golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en React (`web/equipos`, `web/prestamos`) con el sistema de diseño de la plantilla, inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** todas las rutas validan el token de identidad de Google (correo verificado, emitido para el cliente OAuth de la aplicación), de una persona o de una cuenta de servicio. Sin token válido, 401 «Inicia sesión con Google.».
- **Cuentas de IT:** las de la variable de entorno `CORREOS_IT`, separadas por comas y comparadas sin distinguir mayúsculas; se fija en la configuración del despliegue, no en el código.
- **Hoy:** el día en la zona horaria de Madrid, de un reloj que el código recibe para que los tests lo fijen.
- **Persistencia:** cada contexto escribe solo en sus colecciones; no hay transacciones que crucen contextos.
- **Contratos primero:** el contrato se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: las rutas no llevan el prefijo `/api/<contexto>/` (por ejemplo, `/api/equipos/{id}/solicitud` está en el contexto `prestamos`) y los errores son `{"error": "<mensaje>"}` en `application/json`, no RFC 9457.
- [ADR 0002](../docs/adr/0002-un-prestamo-activo-por-equipo.md): un equipo tiene como mucho una reserva o un préstamo activo, garantizado con una transacción de Firestore sobre su estado.
- [ADR 0003](../docs/adr/0003-nombre-de-equipo-unico.md): el nombre de un equipo es único, garantizado con un documento por nombre normalizado.

No hay decisiones pendientes.

## Supuestos

- [SUPUESTO] El listado de equipos (`GET /api/equipos`) está en el contexto `prestamos`, porque muestra el estado, la persona y la fecha de devolución, que son datos de los préstamos; `equipos` solo da de alta.
- [SUPUESTO] El estado `devuelto` solo existe en el historial; un equipo devuelto vuelve a `disponible`.
- [SUPUESTO] Una reserva se mantiene hasta que IT la entrega: no hay liberación automática ni anulación.
- [SUPUESTO] No hay duración máxima de préstamo ni ampliación.
- [SUPUESTO] Una persona puede tener varios equipos a la vez.
- [SUPUESTO] El préstamo en el mostrador también rechaza la persona vacía con «Faltan la persona o la fecha de devolución»; el anexo no dice si valida el formato del correo, así que no se valida.
- [SUPUESTO] Los equipos aparecen en el listado en el orden de su nombre; el anexo no fija un orden.
