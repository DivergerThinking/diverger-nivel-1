# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta. Tiene un nombre único. | equipos | `Equipment` |
| Nombre normalizado | El nombre del equipo sin espacios en los extremos y en minúsculas; dos equipos no pueden compartirlo. | equipos | `normalizedName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado para llevarse un equipo disponible con una fecha de devolución; deja el equipo reservado. | prestamos | `Request` |
| Reserva | Situación de un equipo pedido que IT aún no ha entregado. | prestamos | `Reservation` |
| Entrega | Paso de un equipo reservado a prestado cuando IT se lo da a la persona. | prestamos | `Handover` |
| Préstamo | Periodo en que una persona tiene un equipo, desde la reserva o el mostrador hasta la devolución. | prestamos | `Loan` |
| Préstamo en el mostrador | Préstamo que IT apunta directamente, sin solicitud previa. | prestamos | `CounterLoan` |
| Devolución | Paso de un equipo prestado a disponible. | prestamos | `Return` |
| Fecha de devolución | Día en que la persona devolverá el equipo, como texto `AAAA-MM-DD`. | prestamos | `returnDate` |
| Préstamo vencido | Préstamo de un equipo prestado cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo, del más reciente al más antiguo. | prestamos | `LoanHistory` |
| Persona | Correo de quien tiene el equipo; en cada operación, el correo del token. | prestamos | `person` |
| Cuenta de IT | Cuenta cuyo correo está en `CORREOS_IT`. | prestamos, equipos | `itAccount` |
