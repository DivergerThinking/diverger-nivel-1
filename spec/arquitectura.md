# Arquitectura: Préstamo de equipos de la oficina

## Resumen

Aplicación para que los empleados vean los equipos de la oficina y los pidan prestados, e IT dé de alta equipos, los entregue, preste en el mostrador, apunte devoluciones y revise vencidos e historial. Se divide en dos contextos: `equipos`, el inventario, y `prestamos`, lo que pasa con cada equipo y su estado.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos -- lee equipos --> equipos
```

## Despliegue

Golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en React (`web/equipos`, `web/prestamos`) con el sistema de diseño del golden path, inicio de sesión con Google y Firestore a través del puerto de persistencia.

## Piezas transversales

- **Inicio de sesión:** token de identidad de Google con el correo verificado, emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio. Sin él, 401 «Inicia sesión con Google.». Las cuentas de IT son las de la variable de entorno `CORREOS_IT`, separadas por comas y comparadas sin distinguir mayúsculas; con otra cuenta, las operaciones de IT responden 403 «Solo IT puede hacer esto.».
- **Persistencia:** Firestore a través del puerto de persistencia; cada contexto escribe solo en sus colecciones y no hay transacciones entre contextos.
- **Hoy:** el día actual en la zona horaria de Madrid, de un reloj que el código recibe para poder fijarlo en los tests.
- **Contratos primero:** el contrato se escribe y se aprueba antes que el código. Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo, con una transacción de Firestore.
- [ADR 0002](../docs/adr/0002-nombre-de-equipo-unico.md): nombre de equipo único con un documento por nombre normalizado.
- [ADR 0003](../docs/adr/0003-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en vez de las convenciones del formato: sin prefijo `/api/<contexto>/` en las rutas y con errores `{"error": "<mensaje>"}` en `application/json` en lugar de RFC 9457.

No hay decisiones pendientes.

## Supuestos

- [SUPUESTO] `GET /api/equipos` es del contexto `prestamos`, porque el estado de cada equipo sale de sus préstamos; lee los equipos a través del `index.ts` de `equipos`.
- [SUPUESTO] El orden del historial usa el momento de creación de cada préstamo; el de vencidos, la fecha de devolución y, a igualdad, el momento de creación.
- [SUPUESTO] Las pantallas de IT se muestran cuando `GET /api/prestamos/vencidos` responde; si responde 403, la cuenta no es de IT.
