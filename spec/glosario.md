# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta, identificado por su nombre único. | equipos | `Equipment` |
| Nombre del equipo | Texto que identifica el equipo; dos nombres son el mismo si solo cambian mayúsculas o espacios al principio o al final. | equipos | `name` |
| Estado | Situación de un equipo: `disponible`, `reservado` o `prestado`. | prestamos | `status` |
| Situación del equipo | Estado actual de un equipo, con la persona y la devolución cuando está reservado o prestado. | prestamos | `EquipmentSituation` |
| Solicitud | Petición de un empleado para llevarse un equipo disponible; lo deja reservado. | prestamos | `Request` |
| Reserva | Estado de un equipo pedido que IT aún no ha entregado. | prestamos | `Reservation` |
| Entrega | Paso de un equipo reservado a prestado, con la misma persona y devolución. | prestamos | `Handover` |
| Préstamo | Periodo en que una persona tiene un equipo; también el préstamo en el mostrador que hace IT. | prestamos | `Loan` |
| Devolución | Fecha `AAAA-MM-DD` en que se devolverá el equipo; también el acto de apuntar que se ha devuelto. | prestamos | `returnDate` / `Return` |
| Persona | Correo de quien tiene el equipo reservado o prestado. | prestamos | `person` |
| Préstamo vencido | Préstamo cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo, con estado `reservado`, `prestado` o `devuelto`. | prestamos | `History` |
| Cuenta de IT | Correo incluido en la variable `CORREOS_IT`, sin distinguir mayúsculas. | prestamos | `isItAccount` |
