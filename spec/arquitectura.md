# Arquitectura: Préstamo de equipos de la oficina

## Resumen

La aplicación gestiona el préstamo de portátiles, monitores y proyectores de la oficina. Se divide en dos contextos: `equipos`, que guarda el inventario y sabe qué cuentas son de IT, y `prestamos`, que lleva el ciclo de cada préstamo (solicitud, entrega, préstamo en el mostrador y devolución), muestra los equipos con su estado, los vencidos y el historial, y garantiza que un equipo no se presta dos veces a la vez.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos[Préstamos] -->|listarEquipos, obtenerEquipo, esCuentaDeIT| equipos[Equipos]
  inventario[Inventario de IT] -->|API| prestamos
  inventario -->|API| equipos
```

## Despliegue

El golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas en `web/equipos` y `web/prestamos`, inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** la plantilla comprueba el token de Google en todas las rutas de `/api` y responde 401 «Inicia sesión con Google.» sin un token válido. La persona de cada operación es el correo del token.
- **Cuentas de IT:** la variable de entorno `CORREOS_IT`, con correos separados por comas, fijada en la configuración del despliegue. La lee el contexto `equipos` y la ofrece con `esCuentaDeIT`.
- **Persistencia:** cada contexto escribe solo en sus colecciones (`equipos_*`, `prestamos_*`) a través de `lib/datos.ts`; no hay transacciones que crucen contextos.
- **Contratos primero:** el contrato de cada contexto se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato. Sustituye el prefijo de ruta `/api/<contexto>/` por las rutas del cliente y el formato de error RFC 9457 por `{"error": "<mensaje>"}` en `application/json`.
- [ADR 0002](../docs/adr/0002-nombre-de-equipo-unico.md): unicidad del nombre del equipo con un índice por nombre normalizado.
- [ADR 0003](../docs/adr/0003-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo, con una transacción.
- [ADR 0004](../docs/adr/0004-listado-de-equipos-en-prestamos.md): el listado de equipos con su estado lo sirve `prestamos`.

No quedan decisiones pendientes.

## Supuestos

- [SUPUESTO] La lista `CORREOS_IT` se añade a las variables de entorno del despliegue (`variables_entorno` de `infra/staging.tfvars`); sin ella, nadie es de IT.
- [SUPUESTO] Un préstamo en el mostrador para un equipo reservado responde 409 «El equipo no está disponible», como dice la API del cliente.
- [SUPUESTO] El id de un equipo lo genera la aplicación y es opaco para el cliente.
- [SUPUESTO] La validación de la persona en el préstamo en el mostrador solo comprueba que no esté vacía: la API del cliente no pide comprobar el formato del correo.
- [SUPUESTO] Los criterios de aceptación usan los mensajes de la API del cliente; si alguno difiere, manda la API del cliente.
