# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta. Tiene id y nombre único. | equipos | `Equipment` |
| Nombre del equipo | Nombre con el que IT da de alta un equipo. Dos nombres son el mismo si solo cambian las mayúsculas o los espacios al principio o al final. | equipos | `equipmentName` |
| Estado del equipo | `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Préstamo | Uso de un equipo por una persona hasta una fecha de devolución. Su estado es `reservado`, `prestado` o `devuelto`. | prestamos | `Loan` |
| Préstamo activo | El préstamo reservado o prestado de un equipo; como mucho hay uno por equipo. | prestamos | `ActiveLoan` |
| Solicitud | Petición de un empleado que deja un equipo reservado a su nombre. | prestamos | `Request` |
| Entrega | Paso de un equipo reservado a prestado cuando IT se lo da a quien lo pidió. | prestamos | `Handover` |
| Préstamo en el mostrador | Préstamo que IT hace directamente a una persona, sin solicitud previa. | prestamos | `DeskLoan` |
| Devolución | Momento en que IT apunta que un equipo prestado ha vuelto; el equipo queda disponible. | prestamos | `Return` |
| Fecha de devolución | Fecha `AAAA-MM-DD` en que la persona devolverá el equipo. | prestamos | `returnDate` |
| Préstamo vencido | Préstamo prestado cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo, del más reciente al más antiguo. | prestamos | `LoanHistory` |
| Persona | Correo de quien tiene o pidió el equipo. | prestamos | `person` |
| Cuenta de IT | Cuenta cuyo correo está en la variable `CORREOS_IT`, sin distinguir mayúsculas. | equipos, prestamos | `isItAccount` |
