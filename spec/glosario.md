# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta. Tiene un id y un nombre único. | equipos, prestamos | `Equipment` |
| Nombre normalizado | El nombre del equipo en minúsculas y sin espacios al principio ni al final; dos equipos no comparten nombre normalizado. | equipos | `normalizedName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado de un equipo disponible, con su fecha de devolución; deja el equipo reservado. | prestamos | `Request` |
| Reserva | Situación de un equipo pedido y aún no entregado. | prestamos | `Reservation` |
| Entrega | Paso de un equipo reservado a prestado, que hace IT. | prestamos | `Handover` |
| Préstamo | Uso de un equipo por una persona hasta su fecha de devolución, desde la solicitud o desde el mostrador hasta la devolución. | prestamos | `Loan` |
| Préstamo en el mostrador | Préstamo directo que hace IT a una persona, sin solicitud previa. | prestamos | `CounterLoan` |
| Devolución | Momento en que IT apunta que un equipo prestado ha vuelto; queda disponible. | prestamos | `Return` |
| Fecha de devolución | Fecha `AAAA-MM-DD` en que el equipo debe volver. | prestamos | `returnDate` |
| Persona | Correo de quien tiene el equipo reservado o prestado. | prestamos | `person` |
| Préstamo vencido | Equipo prestado cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo, cada uno con persona, devolución y estado (`reservado`, `prestado` o `devuelto`). | prestamos | `LoanHistory` |
| Cuenta de IT | Cuenta cuyo correo está en la variable de entorno `CORREOS_IT`, sin distinguir mayúsculas. | equipos, prestamos | `isItAccount` |
| Empleado | Cualquier persona con sesión iniciada con su cuenta de Google. | equipos, prestamos | `Employee` |
