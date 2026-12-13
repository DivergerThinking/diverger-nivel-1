# Arquitectura: Préstamo de equipos de la oficina

## Resumen

La aplicación permite a los empleados ver los equipos de la oficina y pedir uno libre, y a IT dar de alta equipos, entregarlos, prestar en el mostrador, apuntar devoluciones, ver los vencidos y consultar el historial. El inventario de IT se conecta por la misma API. Se divide en dos contextos: «Equipos», que mantiene el inventario, y «Préstamos», que lleva lo que pasa con cada equipo y depende del primero.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos[Préstamos] -->|listarEquipos, obtenerEquipo| equipos[Equipos]
```

## Despliegue

Golden path de la constitución: un servicio de Cloud Run con Node.js y TypeScript, un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en React (`web/equipos`, `web/prestamos`) con el sistema de diseño `web/kit/`, inicio de sesión con Google y Firestore a través del puerto `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** token de identidad de Google con el correo verificado, emitido para el cliente OAuth de la aplicación (`GOOGLE_CLIENT_ID`), de una persona o de una cuenta de servicio. Las cuentas de IT son las de la variable de entorno `CORREOS_IT`, separadas por comas y sin distinguir mayúsculas.
- **Persistencia:** cada contexto escribe solo sus colecciones, a través de `lib/datos.ts`; no hay transacciones entre contextos.
- **Contratos primero:** el contrato de cada contexto se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente de `intent.md` en lugar de las convenciones del formato: sin prefijo `/api/<contexto>/` (rutas como `/api/equipos/{id}/solicitud` y `/api/prestamos/vencidos`) y con errores `{"error": "<mensaje>"}` en `application/json` en lugar de RFC 9457. `POST /api/equipos` es de «Equipos»; el resto de rutas, de «Préstamos».
- [ADR 0002](../docs/adr/0002-nombre-de-equipo-unico.md): unicidad del nombre de equipo con una transacción.
- [ADR 0003](../docs/adr/0003-un-prestamo-activo-por-equipo.md): un equipo no se reserva ni se presta dos veces, con una transacción sobre su estado.

Sin decisiones pendientes.

## Supuestos

- [SUPUESTO] `GET /api/equipos` pertenece a «Préstamos», porque el estado, la persona y la devolución son datos de ese contexto; lee el nombre de cada equipo de «Equipos».
- [SUPUESTO] Las pantallas de IT saben que la cuenta es de IT llamando a `prestamos.listarVencidos`, que responde 403 a las demás cuentas.
- [SUPUESTO] El formato del `id` de un equipo lo elige la aplicación (un identificador de texto generado); la API fijada no lo define.
- [SUPUESTO] Las respuestas 401 y 403 de cada operación se documentan en su contrato aunque la tabla de la API fijada las dé como regla general.
