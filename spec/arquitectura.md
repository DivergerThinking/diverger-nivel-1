# Arquitectura: Préstamo de equipos de la oficina

## Resumen

La aplicación gestiona el préstamo de los equipos de la oficina. Los empleados ven los equipos y piden uno libre; IT da de alta equipos, los entrega, presta en el mostrador, apunta devoluciones y consulta los vencidos y el historial. El inventario de IT usa la misma API. Se divide en dos contextos: `equipos` (el inventario) y `prestamos` (lo que le pasa a cada equipo con el tiempo).

## Mapa de contextos

```mermaid
flowchart LR
  prestamos[Préstamos] -->|listarEquipos, obtenerEquipo| equipos[Equipos]
```

## Despliegue

Golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en `web/equipos` y `web/prestamos`, inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** toda ruta exige un token de identidad de Google con el correo verificado, emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio. Sin él, 401 «Inicia sesión con Google.». La persona es el correo del token.
- **Cuentas de IT:** las de la variable de entorno `CORREOS_IT`, separadas por comas y comparadas sin distinguir mayúsculas, fijada en la configuración del despliegue. Las operaciones de IT responden 403 «Solo IT puede hacer esto.» a las demás.
- **Hoy:** el día en la zona horaria de Madrid, obtenido de un reloj que el código recibe para poder fijarlo en los tests.
- **Contratos primero:** el contrato se escribe y aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-prestamo-activo-por-equipo.md): un documento de préstamo activo por equipo, creado solo si no existe, para que un equipo nunca se preste dos veces a la vez.
- [ADR 0002](../docs/adr/0002-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en vez de las convenciones del formato: sin el prefijo de rutas `/api/<contexto>/` y con errores `{"error": "<mensaje>"}` en `application/json` en vez de RFC 9457.

## Supuestos

- [SUPUESTO] La unicidad del nombre de equipo se garantiza con un documento por nombre normalizado creado solo si no existe, con el mismo mecanismo del ADR 0001.
- [SUPUESTO] El historial ordena los préstamos por la fecha y hora en que empezaron.
- [SUPUESTO] Una solicitud con fecha de devolución igual a hoy es válida.
- [SUPUESTO] Una reserva que IT nunca entrega se queda reservada: no hay operación de cancelación.
- [SUPUESTO] Ante un id que no existe y una cuenta que no es de IT, se responde 403 antes de comprobar el equipo.
- [SUPUESTO] El id de los equipos es un texto generado por la aplicación.
