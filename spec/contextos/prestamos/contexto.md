# Contexto «Préstamos»

## Propósito

Registra lo que pasa con cada equipo a lo largo del tiempo: solicitudes, entregas, préstamos en el mostrador y devoluciones. Sabe en qué estado está cada equipo, quién lo tiene y hasta cuándo, qué préstamos han vencido y el historial de cada uno.

## Modelo

- **Estado del equipo** (agregado, uno por equipo): `estado` (`disponible`, `reservado` o `prestado`), `persona` y `devolucion` cuando no está disponible.
- **Historial**: líneas con `persona`, `devolucion` y `estado` (`reservado`, `prestado` o `devuelto`), con su fecha de alta para ordenarlas.
- **Fecha de devolución**: texto `AAAA-MM-DD` de una fecha que existe; **Hoy**: el día en Madrid.
- Un equipo sin documento de estado está disponible.

## Invariantes

- Un equipo no está reservado o prestado dos veces a la vez: de dos peticiones simultáneas sobre un equipo disponible (solicitudes o préstamos en el mostrador), una sale bien y la otra recibe 409 «El equipo no está disponible» (concurrencia, [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md)).
- Solicitud: la fecha es obligatoria (400 «Falta la fecha de devolución»), real (400 «La fecha de devolución no es válida») y no anterior a hoy (400 «La fecha de devolución ya ha pasado»); el equipo debe existir (404 «No existe el equipo») y estar disponible (409 «El equipo no está disponible»). La persona es el correo del token.
- Entrega: solo un equipo reservado (409 «El equipo no está reservado»); pasa a prestado con la misma persona y fecha.
- Préstamo en el mostrador: persona y fecha obligatorias (400 «Faltan la persona o la fecha de devolución»), fecha real (400 «La fecha de devolución no es válida»), que puede ser anterior a hoy; el equipo debe estar disponible (409 «El equipo no está disponible»).
- Devolución: solo un equipo prestado (409 «El equipo no está prestado»); queda disponible, sin persona ni fecha.
- Vencidos: los equipos prestados con fecha de devolución anterior a hoy, del más antiguo al más reciente.
- Historial: del más reciente al más antiguo.
- Entrega, préstamo en el mostrador, devolución, vencidos e historial son solo de IT (403 «Solo IT puede hacer esto.»); toda petición sin token válido recibe 401 «Inicia sesión con Google.».

## Persistencia

- `estadosEquipo`: un documento por equipo, con id el del equipo.
- `historialPrestamos`: una línea por reserva o préstamo, con el id del equipo.
- Cada cambio de estado escribe el estado y la línea del historial en una sola transacción, solo sobre estas colecciones.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`, `Equipo`. Para listar los equipos con su nombre y saber si un equipo existe.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md): un préstamo activo por equipo con transacción de Firestore.
- [ADR 0003](../../../docs/adr/0003-api-fijada-por-el-cliente.md): la API sigue la fijada por el cliente.
