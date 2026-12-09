# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta; tiene id y nombre único. | equipos | `Equipment` |
| Nombre normalizado | El nombre de un equipo sin espacios al principio ni al final y en minúsculas; dos equipos no pueden compartirlo. | equipos | `normalizedName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado para llevarse un equipo disponible; lo deja reservado a su nombre. | prestamos | `Request` |
| Reserva | Estado de un equipo pedido que IT aún no ha entregado. | prestamos | `Reservation` |
| Entrega | Paso de reservado a prestado que apunta IT. | prestamos | `Handover` |
| Préstamo | Equipo en manos de una persona hasta su fecha de devolución. | prestamos | `Loan` |
| Préstamo en el mostrador | Préstamo que IT apunta directamente, sin solicitud previa. | prestamos | `DeskLoan` |
| Préstamo activo | La reserva o el préstamo vigente de un equipo; como mucho uno por equipo. | prestamos | `ActiveLoan` |
| Devolución | Paso de prestado a disponible que apunta IT. | prestamos | `Return` |
| Fecha de devolución | Fecha `AAAA-MM-DD` en que la persona devolverá el equipo. | prestamos | `returnDate` |
| Préstamo vencido | Préstamo cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo, con estado `reservado`, `prestado` o `devuelto`. | prestamos | `LoanHistory` |
| Persona | Correo de quien tiene el equipo; en una operación, el correo del token. | prestamos | `person` |
| Cuenta de IT | Correo que está en la variable de entorno `CORREOS_IT`, comparado sin distinguir mayúsculas. | equipos, prestamos | `itAccount` |
