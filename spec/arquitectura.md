# Arquitectura: Préstamo de equipos de la oficina

## Resumen

La aplicación gestiona el préstamo de los equipos de la oficina. Se divide en dos contextos: **equipos**, que guarda el inventario y da de alta los equipos, y **prestamos**, que guarda el estado de cada equipo y sus préstamos (solicitudes, anulaciones, entregas, préstamos en el mostrador, devoluciones, vencidos e historial). Los empleados y el inventario de IT usan la misma API.

## Mapa de contextos

```mermaid
flowchart LR
  prestamos -- lee equipos --> equipos
  inventario[Inventario de IT] -- API --> prestamos
  inventario -- API --> equipos
```

## Despliegue

El golden path de la constitución: un servicio de Cloud Run con un módulo por contexto (`src/equipos`, `src/prestamos`), pantallas React en `web/equipos` y `web/prestamos`, inicio de sesión con Google y Firestore a través del puerto de persistencia `lib/datos.ts`.

## Piezas transversales

- **Inicio de sesión:** la comprobación común de la plantilla exige un token de identidad de Google válido en todas las rutas y responde 401 «Inicia sesión con Google.» sin él. La cuenta de servicio del inventario de IT entra igual.
- **Cuentas de IT:** cada contexto comprueba si el correo de la sesión está en la variable de entorno `CORREOS_IT` (separada por comas, sin distinguir mayúsculas) antes de una operación «Solo IT».
- **Persistencia:** cada contexto escribe solo en sus colecciones; no hay transacciones entre contextos.
- **Contratos primero:** el contrato se escribe y se aprueba antes que el código.
- Un cambio de contrato es una tarea propia y en serie.

## Decisiones

- [ADR 0001](../docs/adr/0001-api-fijada-por-el-inventario.md): los contratos siguen la API fijada por el cliente en `intent.md` en lugar de las convenciones del formato: sin el prefijo `/api/<contexto>/` en las rutas y con errores `{"error": "<mensaje>"}` en `application/json` en lugar de RFC 9457.
- [ADR 0002](../docs/adr/0002-un-prestamo-activo-por-equipo.md): una transacción sobre el estado del equipo garantiza que no se reserve o preste dos veces.
- [ADR 0003](../docs/adr/0003-nombre-de-equipo-unico.md): un documento por nombre normalizado garantiza que el nombre de un equipo es único.
- [ADR 0004](../docs/adr/0004-la-reserva-anulada-se-borra.md): anular una reserva la borra, con la operación `POST /api/equipos/{id}/anulacion`, que amplía la API fijada por el cliente sin cambiar ninguna de sus rutas.

## Supuestos

- [SUPUESTO] La lista de equipos (`GET /api/equipos`) la sirve `prestamos`, porque necesita el estado de cada equipo; `equipos` solo da de alta.
- [SUPUESTO] Un equipo sin documento de estado está disponible.
- [SUPUESTO] El nombre del equipo se guarda y se devuelve tal como llega; la forma normalizada solo sirve para detectar repetidos.
- [SUPUESTO] La primera pantalla tras iniciar sesión es la lista de equipos, que ve cualquier persona.
- [SUPUESTO] Las comprobaciones de 403 de las operaciones «Solo IT» de `prestamos` se construyen con cada operación.
- [SUPUESTO] IT tampoco puede anular la reserva de otra persona; una cuenta de IT sí anula una reserva propia.
- [SUPUESTO] Los mensajes de la anulación son «Solo puede anular la reserva quien la hizo» (403) y «El equipo no está reservado» (409, también si ya se ha entregado).
- [SUPUESTO] Anular no pide motivo ni avisa a IT.
- [SUPUESTO] La búsqueda por nombre filtra mientras se escribe, sin botón. Los espacios al principio y al final de lo escrito no cuentan y las tildes sí: «portatil» no encuentra el «Portátil 07».
- [SUPUESTO] La búsqueda solo reduce la lista de la pantalla «Equipos»: los desplegables para pedir y anular siguen con todas sus opciones, y «Mostrador de IT» e «Historial de un equipo» no la tienen.
- [SUPUESTO] «Mis equipos» es una lista propia dentro de la pantalla «Equipos», encima de la lista completa, y la búsqueda por nombre no la reduce. Un préstamo vencido sale el primero, por su fecha, sin aviso especial.
- [SUPUESTO] Si en el mostrador IT escribe en `persona` algo que no es el correo, ese préstamo no sale en «Mis equipos» de nadie, porque la API acepta cualquier texto.
