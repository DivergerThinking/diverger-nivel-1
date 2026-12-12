# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta. Tiene un id y un nombre único. | equipos | `Equipment` |
| Nombre normalizado | El nombre de un equipo sin espacios al principio ni al final y en minúsculas; decide si dos nombres son el mismo. | equipos | `normalizedName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado para llevarse un equipo disponible; lo deja reservado a su nombre. | prestamos | `Request` |
| Reserva | Situación de un equipo pedido por un empleado que IT aún no le ha entregado. | prestamos | `Reservation` |
| Entrega | Paso de un equipo reservado a prestado, con la misma persona y fecha de devolución. | prestamos | `Handover` |
| Préstamo | Registro de que una persona tiene o ha tenido un equipo, con su fecha de devolución y su estado (`reservado`, `prestado` o `devuelto`). | prestamos | `Loan` |
| Préstamo en el mostrador | Préstamo que IT registra directamente a una persona, sin solicitud previa. | prestamos | `CounterLoan` |
| Devolución | Paso de un equipo prestado a disponible; el préstamo queda devuelto. | prestamos | `Return` |
| Fecha de devolución | Día, como texto `AAAA-MM-DD`, en que la persona devolverá el equipo. | prestamos | `returnDate` |
| Persona | El correo de quien tiene el equipo o hace la operación. | prestamos | `person` |
| Préstamo vencido | Préstamo de un equipo prestado cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo, del más reciente al más antiguo. | prestamos | `LoanHistory` |
| Cuenta de IT | Correo incluido en la variable de entorno `CORREOS_IT`, comparado sin distinguir mayúsculas. | equipos, prestamos | `isItAccount` |
