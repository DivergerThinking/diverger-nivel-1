# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta. Tiene un nombre único. | equipos, prestamos | `Equipment` |
| Nombre del equipo | Texto con el que IT da de alta un equipo. Dos nombres son el mismo si solo cambian las mayúsculas o los espacios al principio o al final. | equipos | `name` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado para llevarse un equipo libre; deja el equipo reservado a su nombre. | prestamos | `Request` |
| Reserva | Situación de un equipo pedido que IT aún no ha entregado. | prestamos | `Reservation` |
| Anulación | Acción con la que quien reservó un equipo renuncia a él antes de la entrega; queda disponible. | prestamos | `Cancellation` |
| Entrega | Paso de un equipo reservado a prestado, cuando IT se lo da a quien lo pidió. | prestamos | `Handover` |
| Préstamo en el mostrador | Préstamo que IT hace directamente a una persona, sin solicitud previa. | prestamos | `CounterLoan` |
| Préstamo | Periodo en que un equipo está a nombre de una persona, desde la reserva o el mostrador hasta la devolución. | prestamos | `Loan` |
| Persona | Correo de quien tiene el equipo reservado o prestado. | prestamos | `person` |
| Fecha de devolución | Día, en formato AAAA-MM-DD, en que el equipo se tiene que devolver. | prestamos | `returnDate` |
| Devolución | Momento en que IT apunta que un equipo prestado vuelve; queda disponible. | prestamos | `Return` |
| Préstamo vencido | Préstamo de un equipo prestado cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Días de retraso | Días naturales desde la fecha de devolución de un préstamo vencido hasta hoy en Madrid. | prestamos | `daysOverdue` |
| Historial | Lista de los préstamos de un equipo, con su persona, fecha de devolución y estado (`reservado`, `prestado` o `devuelto`). | prestamos | `LoanHistory` |
| Cuenta de IT | Correo incluido en la variable de entorno `CORREOS_IT`, sin distinguir mayúsculas. | equipos, prestamos | `isItAccount` |
| Empleado | Cualquier persona con sesión cuyo correo no está en `CORREOS_IT`. | prestamos | `Employee` |
