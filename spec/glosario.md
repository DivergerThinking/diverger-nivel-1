# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta. Tiene un id y un nombre único. | equipos, prestamos | `Equipment` |
| Nombre normalizado | El nombre de un equipo sin espacios al principio ni al final y en minúsculas; dos equipos no pueden tenerlo igual. | equipos | `normalizedName` |
| Estado | Situación de un equipo: `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado de un equipo disponible con una fecha de devolución; deja el equipo reservado. | prestamos | `Request` |
| Reserva | Estado de un equipo pedido por un empleado que IT aún no ha entregado. | prestamos | `Reservation` |
| Entrega | Paso de un equipo reservado a prestado, hecho por IT. | prestamos | `Handover` |
| Préstamo | Periodo en que un equipo está reservado o prestado a una persona hasta su devolución. | prestamos | `Loan` |
| Préstamo en el mostrador | Préstamo que IT hace directamente a una persona, sin solicitud previa. | prestamos | `CounterLoan` |
| Devolución | Momento en que IT apunta que el equipo ha vuelto; queda disponible. | prestamos | `Return` |
| Fecha de devolución | Fecha `AAAA-MM-DD` en que la persona devolverá el equipo. | prestamos | `returnDate` |
| Persona | Correo de quien tiene un equipo reservado o prestado. | prestamos | `person` |
| Préstamo vencido | Equipo prestado cuya fecha de devolución es anterior a hoy, el día en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo con su estado: `reservado`, `prestado` o `devuelto`. | prestamos | `LoanHistory` |
| Cuenta de IT | Cuenta cuyo correo está en la variable `CORREOS_IT`. | equipos, prestamos | `itAccount` |
