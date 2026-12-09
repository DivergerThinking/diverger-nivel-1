# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta, con un nombre único. | equipos | `Equipo` |
| Nombre normalizado | El nombre de un equipo sin espacios al principio ni al final y en minúsculas; dos equipos no pueden compartirlo. | equipos | `nombreNormalizado` |
| Cuenta de IT | Correo que está en la variable de entorno `CORREOS_IT`, comparado sin distinguir mayúsculas. | equipos, prestamos | `esCuentaIt` |
| Persona | Correo de quien tiene un equipo reservado o prestado; en cada operación, el correo del token. | prestamos | `persona` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EstadoEquipo` |
| Solicitud | Petición de un empleado para un equipo disponible, con fecha de devolución; deja el equipo reservado. | prestamos | `Solicitud` |
| Entrega | Paso de un equipo reservado a prestado, con la misma persona y fecha. | prestamos | `Entrega` |
| Préstamo en el mostrador | Préstamo directo de IT de un equipo disponible a una persona. | prestamos | `PrestamoMostrador` |
| Devolución | Apunte de IT que deja un equipo prestado otra vez disponible. | prestamos | `Devolucion` |
| Fecha de devolución | Texto `AAAA-MM-DD` de una fecha que existe. | prestamos | `devolucion` |
| Hoy | El día en Madrid. | prestamos | `hoyEnMadrid` |
| Préstamo vencido | Equipo prestado cuya fecha de devolución es anterior a hoy. | prestamos | `PrestamoVencido` |
| Historial | Lista de las reservas y préstamos de un equipo, con estado `reservado`, `prestado` o `devuelto`. | prestamos | `Historial` |
