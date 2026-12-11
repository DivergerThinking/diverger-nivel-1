# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Un portátil, monitor, proyector u otro aparato de la oficina que se presta. Tiene id y nombre. | equipos, prestamos | `Equipment` |
| Nombre normalizado | El nombre del equipo sin espacios al principio ni al final y en minúsculas; dos equipos no pueden compartirlo. | equipos | `normalizedName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de una persona para llevarse un equipo disponible; deja el equipo reservado a su nombre. | prestamos | `Request` |
| Reserva | Situación de un equipo pedido que IT aún no ha entregado. | prestamos | `Reservation` |
| Entrega | Paso de una reserva a préstamo cuando IT da el equipo a la persona. | prestamos | `Handover` |
| Préstamo | Registro de que una persona tiene o tuvo un equipo, con su fecha de devolución y su estado (`reservado`, `prestado` o `devuelto`). | prestamos | `Loan` |
| Préstamo de mostrador | Préstamo que IT apunta directamente para una persona, sin solicitud previa. | prestamos | `CounterLoan` |
| Devolución | Momento en que IT apunta que el equipo ha vuelto; el préstamo pasa a `devuelto` y el equipo a `disponible`. | prestamos | `Return` |
| Fecha de devolución | Día en que la persona devolverá el equipo, como texto `AAAA-MM-DD`. | prestamos | `returnDate` |
| Ocupación | El préstamo activo (reservado o prestado) de un equipo; como mucho una por equipo. | prestamos | `Occupancy` |
| Préstamo vencido | Préstamo en estado `prestado` cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Los préstamos de un equipo, del más reciente al más antiguo. | prestamos | `History` |
| Persona | El correo de quien hace la operación o de quien tiene el equipo. | equipos, prestamos | `person` |
| Cuenta de IT | Cuenta cuyo correo está en la variable de entorno `CORREOS_IT`, sin distinguir mayúsculas. | equipos, prestamos | `isItAccount` |
