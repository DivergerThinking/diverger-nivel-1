# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor o proyector de la oficina que se presta, identificado por un id y un nombre único. | equipos, prestamos | `Equipment` |
| Nombre del equipo | Nombre con el que IT da de alta un equipo; dos nombres son el mismo si solo se diferencian en mayúsculas o espacios al principio o al final. | equipos | `EquipmentName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado para llevarse un equipo disponible; deja el equipo reservado. | prestamos | `Request` |
| Reserva | Equipo pedido por un empleado que IT aún no le ha entregado. | prestamos | `Reservation` |
| Entrega | Paso en que IT da al empleado el equipo reservado, que queda prestado. | prestamos | `Handover` |
| Préstamo | Periodo en que una persona tiene un equipo, desde la reserva o el préstamo en el mostrador hasta la devolución. | prestamos | `Loan` |
| Préstamo en el mostrador | Préstamo que IT hace directamente a una persona sin solicitud previa. | prestamos | `CounterLoan` |
| Devolución | Paso en que IT apunta que el equipo ha vuelto y queda disponible. | prestamos | `Return` |
| Fecha de devolución | Día en que la persona devolverá el equipo, texto `AAAA-MM-DD`. | prestamos | `returnDate` |
| Persona | Correo de quien tiene reservado o prestado un equipo. | prestamos | `person` |
| Préstamo vencido | Equipo prestado cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo, del más reciente al más antiguo. | prestamos | `LoanHistory` |
| Cuenta de IT | Correo incluido en la variable de entorno `CORREOS_IT`. | equipos, prestamos | `itAccount` |
| Empleado | Cualquier persona con sesión iniciada con su cuenta de Google. | prestamos | `Employee` |
