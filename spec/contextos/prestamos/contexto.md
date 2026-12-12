# Contexto «Préstamos»

## Propósito

Registra qué pasa con cada equipo a lo largo del tiempo: las solicitudes de los empleados, las entregas y los préstamos en el mostrador, las devoluciones, los vencidos y el historial. De aquí sale el estado de cada equipo.

## Modelo

- **Préstamo activo** (agregado): uno como mucho por equipo, con id igual al del equipo. Guarda `persona` (correo), `devolucion` (`AAAA-MM-DD`) y `estado` (`reservado` o `prestado`).
- **Préstamo** (entidad del historial): `equipoId`, `persona`, `devolucion`, `estado` (`reservado`, `prestado` o `devuelto`) y la fecha y hora en que empezó, para ordenar el historial.
- **Estado del equipo** (valor): `disponible` si no hay préstamo activo; si no, el estado del préstamo activo.

## Invariantes

- Un equipo no está reservado o prestado dos veces a la vez. Si llegan dos solicitudes o préstamos en el mostrador a la vez para el mismo equipo disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible». (concurrencia) [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md)
- La fecha de devolución es una fecha que existe en formato `AAAA-MM-DD`: si no, 400 «La fecha de devolución no es válida». Se devuelve tal cual llegó.
- Quien pide un equipo no puede poner una fecha anterior a hoy en Madrid: 400 «La fecha de devolución ya ha pasado». IT sí puede al prestar en el mostrador.
- Solo se entrega un equipo reservado (409 «El equipo no está reservado») y solo se devuelve uno prestado (409 «El equipo no está prestado»).
- Un id que no es de ningún equipo responde 404 «No existe el equipo».
- La persona de una solicitud es el correo del token.
- Entregar, prestar en el mostrador, apuntar la devolución, ver los vencidos y ver el historial son solo de IT: con otra cuenta, 403 «Solo IT puede hacer esto.».
- Toda petición necesita un token de Google válido: sin él, 401 «Inicia sesión con Google.».
- Un préstamo vencido es uno prestado con devolución anterior a hoy en Madrid; los vencidos van del más antiguo al más reciente.

## Persistencia

- `prestamosActivos`: un documento por equipo con préstamo activo, con el id del equipo. Se crea solo si no existe.
- `prestamos`: el historial, un documento por préstamo. Entregar y devolver actualizan el préstamo y el préstamo activo en la misma escritura atómica, dentro de este contexto.

Solo este contexto escribe en ellas, a través del puerto de persistencia del golden path.

## Dependencias

- `equipos`: `listarEquipos`, `obtenerEquipo`. Para saber si un equipo existe y leer su id y su nombre.

## Decisiones

- [ADR 0001](../../../docs/adr/0001-un-prestamo-activo-por-equipo.md): un documento de préstamo activo por equipo, creado solo si no existe.
- [ADR 0002](../../../docs/adr/0002-api-fijada-por-el-cliente.md): la API es la que fijó el cliente.
