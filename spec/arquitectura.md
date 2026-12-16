# Arquitectura: Préstamo de equipos de la oficina

## Resumen

Los empleados ven los equipos de la oficina y piden los que están libres. IT los da de alta, los entrega, los presta en el mostrador, los recoge y revisa los préstamos vencidos y el historial. El inventario de IT usa la misma API con una cuenta de servicio.

La aplicación se reparte en dos contextos:

- **Equipos** (`src/equipos`): qué equipos hay, con un nombre único, y qué cuentas son de IT.
- **Préstamos** (`src/prestamos`): quién tiene cada equipo y hasta cuándo, los vencidos y el historial. También da la lista de equipos con su estado.

## Mapa de contextos

```mermaid
flowchart LR
  personas["Empleados e IT (navegador)"]
  inventario["Inventario de IT"]
  subgraph aplicacion["Aplicación"]
    equipos["Equipos"]
    prestamos["Préstamos"]
  end
  personas --> equipos
  personas --> prestamos
  inventario --> equipos
  inventario --> prestamos
  prestamos -->|"equipos que existen y permiso de IT"| equipos
```

No hay eventos entre contextos: `prestamos` llama a `equipos` dentro del mismo proceso.

## Despliegue

El del golden path, sin cambios: un servicio de Cloud Run con Node.js y TypeScript que sirve la API y las pantallas de React, inicio de sesión con Google y Firestore. Cada contexto es un módulo del mismo servicio.

Configuración del despliegue: `GOOGLE_CLIENT_ID` (cliente OAuth de la aplicación), `FIRESTORE_DATABASE` (base de datos) y `CORREOS_IT` (cuentas de IT).

## Piezas comunes

- **Sesión.** El servidor de la aplicación (`app/server.ts`) comprueba el token de Google antes de cada ruta de la API y responde 401 «Inicia sesión con Google.» si no es válido. Cada contexto recibe el correo de la persona en la petición.
- **Permiso de IT.** Cada operación de IT lo comprueba en el servidor con `esDeIT`, de `equipos`.
- **Persistencia.** Los contextos guardan y leen solo con el puerto `lib/datos.ts`. Cada uno escribe solo en sus colecciones y ninguna transacción cruza contextos.
- **Errores.** Siempre `{"error": "<mensaje>"}`, también los que genera el servidor web al leer la petición.
- **Pantallas.** Usan solo el sistema de diseño, `web/kit/`, y enseñan los mensajes de la API tal cual.
- **Contratos primero.** El contrato se escribe y se aprueba antes que el código, y los tipos se generan de él. Un cambio de contrato es una tarea propia y en serie.

## Decisiones

Los contratos siguen la API fijada por el cliente, que está en `intent.md`, en lugar de dos convenciones del formato: las rutas no llevan el prefijo `/api/<id del contexto>/` y los errores son `{"error": "<mensaje>"}`, no RFC 9457. Lo decide el [ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md).

| ADR | Decisión |
|---|---|
| [ADR 0001](../docs/adr/0001-api-fijada-por-el-cliente.md) | Los contratos siguen la API fijada por el cliente. |
| [ADR 0002](../docs/adr/0002-una-situacion-por-equipo-en-una-transaccion.md) | Cada equipo tiene una situación que se lee y se escribe en una transacción. |
| [ADR 0003](../docs/adr/0003-un-documento-por-nombre-de-equipo.md) | El nombre único de un equipo se guarda en un documento propio. |
| [ADR 0004](../docs/adr/0004-el-permiso-de-it-lo-comprueba-equipos.md) | El permiso de IT se comprueba con una función de `equipos`. |
| [ADR 0005](../docs/adr/0005-la-lista-de-equipos-la-sirve-prestamos.md) | La lista de equipos con su estado la sirve `prestamos`. |

No hay decisiones pendientes.

## Supuestos

- [SUPUESTO] Un nombre que solo tiene espacios cuenta como vacío: sin los espacios del principio y del final no queda nada.
- [SUPUESTO] El nombre de un equipo se guarda y se devuelve sin los espacios del principio y del final, y con sus mayúsculas.
- [SUPUESTO] Una persona que solo tiene espacios, en el préstamo en el mostrador, cuenta como que falta. Su correo se guarda tal como llega.
- [SUPUESTO] Un dato que no es texto cuenta como que falta, y un cuerpo que no es un objeto JSON, como una petición sin datos. La API fijada no dice qué responder en esos casos.
- [SUPUESTO] Si una petición tiene varios errores, se responde el primero en este orden: permiso (403), datos (400), equipo que no existe (404) y estado (409). La API fijada no da el orden.
- [SUPUESTO] La lista de equipos va ordenada por nombre, y los vencidos con la misma fecha de devolución, también.
- [SUPUESTO] Los espacios junto a las comas de `CORREOS_IT` no cuentan.
- [SUPUESTO] Hay cientos de equipos y miles de préstamos, no más: las listas se leen enteras y la API no pagina. El cliente no ha dicho cuántos hay.
- [SUPUESTO] El correo de quien entra se enseña en la pantalla «Equipos», porque sale de la sesión y la API fijada no tiene una operación para pedirlo.
