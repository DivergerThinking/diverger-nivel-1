# Arquitectura

## Resumen

La aplicación gestiona el préstamo de los equipos de la oficina. Los empleados entran con su cuenta de Google, ven los equipos con su estado y piden uno disponible; las cuentas de IT dan de alta los equipos, entregan los reservados, prestan en el mostrador, apuntan las devoluciones y consultan los préstamos vencidos y el historial de cada equipo. El inventario de IT, otro sistema, usa la misma API con una cuenta de servicio.

Se divide en dos contextos delimitados:

- **Equipos** (`equipos`): los equipos y su nombre único, y qué cuentas son de IT.
- **Préstamos** (`prestamos`): lo que les pasa a los equipos con el tiempo, y a partir de ello su estado, los vencidos y el historial.

## Mapa de contextos

```mermaid
flowchart LR
    prestamos[Préstamos] -->|equipos, existencia de un equipo y cuentas de IT| equipos[Equipos]
```

No hay eventos entre contextos.

## Despliegue

El golden path de la constitución: un servicio de Cloud Run con Node.js y TypeScript, un módulo por contexto (`src/equipos` y `src/prestamos`), pantallas en React (`web/equipos` y `web/prestamos`) con el sistema de diseño `web/kit/`, inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión.** Todas las rutas de la API piden un token de identidad de Google válido, con el correo verificado y emitido para el cliente OAuth de la aplicación, de una persona o de una cuenta de servicio. Sin él, el servidor responde 401 con `{"error": "Inicia sesión con Google."}` antes de llegar a ningún contexto. La persona de cada operación es el correo del token.
- **Cuentas de IT.** Las de la variable de entorno `CORREOS_IT`, con los correos separados por comas y sin distinguir mayúsculas. La lista se fija en la configuración del despliegue, no en el código. La comprobación vive en `equipos`, que la expone en su `index.ts`; `prestamos` la usa desde ahí.
- **Persistencia.** Cada contexto escribe solo en sus colecciones, con su id delante (`equipos_…`, `prestamos_…`), y siempre por el puerto de persistencia. No hay transacciones que crucen contextos.
- **Llamadas entre contextos.** En proceso, por el `index.ts` público de cada contexto.
- **Hoy.** El día en curso en Madrid sale de un reloj que el código recibe, para que los tests lo fijen.
- **Contratos primero.** El contrato se escribe y se aprueba antes que el código. Un cambio de contrato es una tarea propia y en serie. Según la constitución, un cambio incompatible lleva además su ADR.

## Decisiones

Los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: las rutas no llevan el prefijo `/api/<id>/` del contexto y los errores son `{"error": "<mensaje>"}` en `application/json`, no RFC 9457 ([ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md)).

Dónde está cada ruta:

| Ruta | Contexto |
|---|---|
| `POST /api/equipos` | `equipos` |
| `GET /api/equipos` | `prestamos` |
| `POST /api/equipos/{id}/solicitud` | `prestamos` |
| `POST /api/equipos/{id}/entrega` | `prestamos` |
| `POST /api/equipos/{id}/prestamo` | `prestamos` |
| `POST /api/equipos/{id}/devolucion` | `prestamos` |
| `GET /api/prestamos/vencidos` | `prestamos` |
| `GET /api/equipos/{id}/historial` | `prestamos` |

Índice de los ADR:

- [ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md): los contratos siguen la API fijada por el cliente.
- [ADR 0002](../docs/adr/0002-un-equipo-no-se-ocupa-dos-veces.md): un equipo tiene como mucho una ocupación, con una transacción del puerto de persistencia.
- [ADR 0003](../docs/adr/0003-nombre-de-equipo-unico.md): el nombre de un equipo es único, con un documento por nombre normalizado en una transacción.
- [ADR 0004](../docs/adr/0004-la-lista-de-equipos-en-prestamos.md): la lista de equipos con su estado la sirve `prestamos`.

No hay decisiones pendientes.

## Supuestos

- [SUPUESTO] `equipos` expone en su `index.ts`, sin ruta HTTP, la lista de equipos, la consulta de un equipo por su id y la comprobación de si una cuenta es de IT. La API del cliente no tiene una ruta para ello y no se añade ninguna.
- [SUPUESTO] El `id` de un equipo es un UUID que genera la aplicación.
- [SUPUESTO] El nombre de un equipo se guarda sin los espacios del principio y del final.
- [SUPUESTO] `GET /api/equipos` devuelve los equipos ordenados por nombre; la API del cliente no fija el orden.
- [SUPUESTO] Dos préstamos vencidos con la misma fecha de devolución se ordenan por el nombre del equipo.
- [SUPUESTO] El historial se ordena por el momento en que se creó cada préstamo.
- [SUPUESTO] Un cuerpo que no es JSON, o un campo que no es texto o está vacío, cuenta como que el campo falta.
- [SUPUESTO] En una petición con varios fallos, el orden es: 401, 403, 400, 404 y 409.
- [SUPUESTO] La `persona` de un préstamo en el mostrador se guarda como llega, sin los espacios del principio y del final, y no se comprueba que sea un correo ni que sea de la empresa.
- [SUPUESTO] Las pantallas de IT se enseñan solo cuando `GET /api/prestamos/vencidos` responde 200 a la sesión; no se añade una ruta para preguntar el rol.
- [SUPUESTO] El contexto `ejemplo` de la plantilla no forma parte de esta especificación.
