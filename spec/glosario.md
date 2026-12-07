# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta, identificado por un id y un nombre único. | equipos, prestamos | `Equipment` |
| Nombre normalizado | El nombre de un equipo sin espacios al principio ni al final y en minúsculas; dos equipos no pueden compartirlo. | equipos | `normalizedName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`, según su préstamo activo. | prestamos | `EquipmentStatus` |
| Préstamo | Uso de un equipo por una persona hasta una fecha de devolución; en el historial está `reservado`, `prestado` o `devuelto`. | prestamos | `Loan` |
| Préstamo activo | La reserva o el préstamo en curso de un equipo; como mucho uno por equipo. | prestamos | `ActiveLoan` |
| Solicitud | Petición de un empleado para un equipo disponible, que lo deja reservado a su nombre. | prestamos | `LoanRequest` |
| Entrega | Paso de un equipo reservado a prestado, hecho por IT. | prestamos | `Handover` |
| Préstamo en el mostrador | Préstamo que IT hace directamente a una persona, sin solicitud previa. | prestamos | `DeskLoan` |
| Devolución | Registro de que un equipo prestado vuelve a estar disponible. | prestamos | `Return` |
| Fecha de devolución | Día, en formato `AAAA-MM-DD`, en que la persona devolverá el equipo. | prestamos | `returnDate` |
| Hoy | El día actual en la zona horaria de Madrid. | prestamos | `today` |
| Préstamo vencido | Préstamo con el equipo prestado y la fecha de devolución anterior a hoy. | prestamos | `OverdueLoan` |
| Persona | El correo de quien tiene un equipo reservado o prestado. | prestamos | `person` |
| Cuenta de IT | Correo incluido en la variable `CORREOS_IT`, comparado sin distinguir mayúsculas. | equipos, prestamos | `itAccount` |
