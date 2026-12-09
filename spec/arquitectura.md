# Arquitectura: Préstamo de equipos de la oficina

## Resumen

Aplicación web y API para prestar los equipos de la oficina. Los empleados ven los equipos y piden uno libre; IT da de alta los equipos, entrega, presta en el mostrador, apunta devoluciones, ve los vencidos y consulta el historial. El inventario de IT se conecta a la misma API.

Se divide en dos contextos:

- **equipos**: qué equipos existen y cómo se llaman.
- **prestamos**: el estado de cada equipo, sus reservas, préstamos, devoluciones e historial. Depende de `equipos`.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos --> equipos
```

## Despliegue

El golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en React (`web/equipos`, `web/prestamos`), inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** token de identidad de Google con el correo verificado, emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio. Sin token válido, 401 «Inicia sesión con Google.».
- **Cuentas de IT:** las de la variable de entorno `CORREOS_IT`, fijada en la configuración del despliegue, comparadas sin distinguir mayúsculas. Con otra cuenta, las operaciones de IT responden 403 «Solo IT puede hacer esto.».
- **Hoy:** el día en Madrid (zona `Europe/Madrid`), obtenido de un reloj que el código recibe para que los tests lo fijen.
- **Persistencia:** cada contexto escribe solo sus colecciones; no hay transacciones entre contextos.
- **Contratos primero:** el contrato se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-prestamo-activo-por-equipo.md): un equipo tiene como mucho una reserva o un préstamo activo, garantizado con una transacción de Firestore.
- [ADR 0002](../docs/adr/0002-nombre-de-equipo-unico.md): el nombre normalizado de un equipo es único, con un documento por nombre.
- [ADR 0003](../docs/adr/0003-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: sin prefijo `/api/<contexto>/` (por ejemplo, `GET /api/equipos` lo sirve `prestamos`) y con errores `{"error": "<mensaje>"}` en `application/json` en lugar de RFC 9457.

## Supuestos

- [SUPUESTO] El estado de un equipo vive en `prestamos` y no en `equipos`, porque lo cambian las reservas y los préstamos; `equipos` solo guarda el nombre.
- [SUPUESTO] El historial guarda también las reservas aún no entregadas, con estado `reservado`.
- [SUPUESTO] Una reserva sigue hasta que IT la entrega; no caduca ni se cancela.
- [SUPUESTO] El correo de la persona del préstamo en el mostrador solo se exige que no falte; no se valida su formato.
- [SUPUESTO] Las pantallas de IT se muestran solo cuando `GET /api/prestamos/vencidos` responde, sin añadir una ruta para saber el rol, porque la API está fijada por el cliente.
