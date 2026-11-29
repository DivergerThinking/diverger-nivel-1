# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Un aparato de la oficina que se presta, con su id y su nombre | equipos | `Device` |
| Nombre normalizado | El nombre de un equipo sin espacios al principio ni al final y en minúsculas; dos equipos no comparten el mismo | equipos | `normalizedName` |
| Cuenta de IT | Una cuenta cuyo correo está en la variable de entorno `CORREOS_IT`, sin distinguir mayúsculas | equipos | `ItAccount` |
| Estado del equipo | Uno de `disponible`, `reservado` o `prestado` | prestamos | `DeviceStatus` |
| Ocupación | Lo que hace que un equipo no esté disponible: está reservado o prestado, con su persona y su fecha de devolución. Un equipo tiene como mucho una | prestamos | `Occupancy` |
| Préstamo | Cada vez que un equipo se reserva o se presta a una persona, con su fecha de devolución y su estado: `reservado`, `prestado` o `devuelto` | prestamos | `Loan` |
| Solicitud | La petición de un equipo disponible, que lo deja reservado a nombre de quien lo pide | prestamos | `LoanRequest` |
| Entrega | El paso de un equipo reservado a prestado, con la misma persona y fecha de devolución | prestamos | `Handover` |
| Préstamo en el mostrador | El préstamo directo de un equipo disponible que hace una cuenta de IT, con la persona y la fecha de devolución | prestamos | `DeskLoan` |
| Devolución | El paso de un equipo prestado a disponible | prestamos | `Return` |
| Persona | El correo de quien tiene el equipo reservado o prestado | prestamos | `borrower` |
| Fecha de devolución | El día en que se devolverá el equipo, como texto `AAAA-MM-DD` | prestamos | `returnDate` |
| Hoy | El día en curso en Madrid | prestamos | `today` |
| Préstamo vencido | Un equipo prestado cuya fecha de devolución es anterior a hoy | prestamos | `OverdueLoan` |
| Historial | Los préstamos de un equipo, del más reciente al más antiguo | prestamos | `LoanHistory` |
