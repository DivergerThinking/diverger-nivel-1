# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta, con un id y un nombre único. | equipos, prestamos | `Equipment` |
| Nombre del equipo | Nombre con el que IT da de alta un equipo; dos nombres son el mismo si solo cambian mayúsculas o espacios en los extremos. | equipos | `EquipmentName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado para llevarse un equipo disponible; deja el equipo reservado a su nombre. | prestamos | `Request` |
| Reserva | Situación de un equipo pedido que IT aún no ha entregado. | prestamos | `Reservation` |
| Entrega | Paso de un equipo reservado a prestado cuando IT se lo da a quien lo pidió. | prestamos | `Handover` |
| Préstamo | Periodo en que una persona tiene un equipo, desde la entrega o el préstamo en el mostrador hasta la devolución. | prestamos | `Loan` |
| Préstamo en el mostrador | Préstamo directo que IT apunta sin solicitud previa. | prestamos | `CounterLoan` |
| Devolución | Momento en que IT apunta que el equipo ha vuelto; queda disponible. | prestamos | `Return` |
| Fecha de devolución | Fecha `AAAA-MM-DD` en que la persona devolverá el equipo. | prestamos | `returnDate` |
| Persona | Correo de quien tiene el equipo reservado o prestado. | prestamos | `person` |
| Préstamo vencido | Préstamo cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de las reservas y préstamos de un equipo, con su estado `reservado`, `prestado` o `devuelto`. | prestamos | `History` |
| Cuenta de IT | Correo incluido en la variable de entorno `CORREOS_IT`. | equipos, prestamos | `isItAccount` |
