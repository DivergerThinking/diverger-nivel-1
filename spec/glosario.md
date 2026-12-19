# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Un portátil, monitor o proyector de la oficina que se presta, identificado por su nombre. | equipos | `Equipment` |
| Nombre normalizado | El nombre sin espacios al principio ni al final y en minúsculas; dos equipos no pueden compartirlo. | equipos | `normalizedName` |
| Cuenta de IT | Una cuenta cuyo correo está en la variable de entorno `CORREOS_IT`, sin distinguir mayúsculas. | equipos | `itAccount` |
| Préstamo | El paso de un equipo por una persona: se reserva o se presta, y se devuelve. | prestamos | `Loan` |
| Estado del equipo | `disponible`, `reservado` o `prestado`, según su préstamo activo. | prestamos | `EquipmentStatus` |
| Estado del préstamo | `reservado`, `prestado` o `devuelto`. | prestamos | `LoanStatus` |
| Préstamo activo | El préstamo reservado o prestado de un equipo; como mucho uno por equipo. | prestamos | `activeLoan` |
| Solicitud | Un empleado pide un equipo disponible; queda reservado a su nombre. | prestamos | `request` |
| Entrega | IT entrega un equipo reservado, que pasa a prestado. | prestamos | `handOver` |
| Préstamo en el mostrador | IT presta directamente un equipo disponible a una persona. | prestamos | `counterLoan` |
| Devolución | IT apunta que un equipo prestado ha vuelto; queda disponible. | prestamos | `return` |
| Persona | El correo de quien tiene el equipo reservado o prestado. | prestamos | `person` |
| Fecha de devolución | La fecha `AAAA-MM-DD` en la que se devolverá el equipo. | prestamos | `returnDate` |
| Préstamo vencido | Un préstamo prestado cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `overdueLoan` |
| Historial | Los préstamos de un equipo, del más reciente al más antiguo. | prestamos | `history` |
