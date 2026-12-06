# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Un portátil, monitor o proyector de la oficina que se presta, identificado por un id y un nombre único. | equipos | `Equipment` |
| Nombre del equipo | Texto que identifica un equipo; dos nombres son el mismo si solo cambian las mayúsculas o los espacios al principio o al final. | equipos | `name` |
| Estado | Situación de un equipo: `disponible`, `reservado` o `prestado`. | prestamos | `status` |
| Préstamo activo | La reserva o el préstamo en curso de un equipo; como mucho uno por equipo. | prestamos | `ActiveLoan` |
| Solicitud | Petición de un empleado para llevarse un equipo disponible; deja el equipo reservado a su nombre. | prestamos | `Request` |
| Entrega | Paso de un equipo reservado a prestado, cuando IT se lo da a la persona. | prestamos | `Handover` |
| Préstamo en el mostrador | Préstamo que IT apunta directamente a una persona, sin solicitud previa. | prestamos | `CounterLoan` |
| Devolución | Momento en que IT apunta que un equipo prestado ha vuelto; queda disponible. | prestamos | `Return` |
| Fecha de devolución | Día, en formato `AAAA-MM-DD`, en que la persona devolverá el equipo. | prestamos | `returnDate` |
| Persona | Correo de quien tiene un equipo reservado o prestado. | prestamos | `person` |
| Préstamo vencido | Equipo prestado cuya fecha de devolución es anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de los préstamos de un equipo, cada uno con su persona, su fecha de devolución y su estado (`reservado`, `prestado` o `devuelto`). | prestamos | `LoanHistory` |
| Cuenta de IT | Cuenta cuyo correo está en la variable de entorno `CORREOS_IT`. | equipos, prestamos | `isItAccount` |
