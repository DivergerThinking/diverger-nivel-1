# Arquitectura: préstamo de equipos de la oficina

## Resumen

La aplicación permite a los empleados ver los equipos de la oficina y pedirlos prestados, y a IT darlos de alta, entregarlos, prestarlos en el mostrador, apuntar devoluciones y consultar vencidos e historial. Se divide en dos contextos: `equipos`, dueño del inventario, y `prestamos`, que registra lo que les pasa a los equipos con el tiempo y da su estado.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos -- comprueba que el equipo existe y lee su nombre --> equipos
```

## Despliegue

Golden path de la constitución: un servicio de Cloud Run con Node.js y TypeScript, un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en React (`web/equipos`, `web/prestamos`) con el sistema de diseño de la plantilla, inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** toda ruta exige el token de identidad de Google, con el correo verificado y emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio; sin él responde 401 «Inicia sesión con Google.». La persona de cada operación es el correo del token.
- **Cuentas de IT:** las de la variable de entorno `CORREOS_IT`, separadas por comas y comparadas sin distinguir mayúsculas; se fija en la configuración del despliegue, no en el código. Las operaciones de IT responden 403 «Solo IT puede hacer esto.» a cualquier otra cuenta.
- **Persistencia:** cada contexto escribe solo en sus colecciones; no hay transacciones entre contextos.
- **Hoy:** el día en la zona horaria de Madrid, tomado de un reloj que el código recibe para que los tests lo fijen.
- **Contratos primero:** el contrato se escribe y se aprueba antes que el código. Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-un-prestamo-o-reserva-activa-por-equipo.md): un equipo tiene como mucho una reserva o un préstamo activo, garantizado con una transacción de Firestore sobre su estado.
- [ADR 0002](../docs/adr/0002-nombre-de-equipo-unico.md): el nombre de un equipo no se repite, con un documento por nombre normalizado.
- [ADR 0003](../docs/adr/0003-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: las rutas no llevan el prefijo `/api/<contexto>/` (por ejemplo, `GET /api/equipos` y `POST /api/equipos/{id}/solicitud` son de `prestamos`) y los errores son `{"error": "<mensaje>"}` en `application/json`, no RFC 9457.

Sin decisiones pendientes.

## Supuestos

- [SUPUESTO] El estado del equipo vive en `prestamos` y no en `equipos`: así cada cambio de estado y su historial se escriben en una misma transacción sin cruzar contextos.
- [SUPUESTO] `prestamos` lee los equipos (existencia y nombre) mediante el `index.ts` de `equipos`; el contrato público de `equipos` solo tiene el alta porque la API del cliente no fija otra lectura de equipos.
- [SUPUESTO] El historial incluye la reserva en curso con estado `reservado`, y una reserva entregada pasa a `prestado` en la misma entrada.
- [SUPUESTO] Las pantallas de IT se muestran solo si `prestamos.listarVencidos` responde, porque es una lectura que solo IT puede hacer.
