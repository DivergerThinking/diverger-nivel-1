# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Portátil, monitor, proyector u otro aparato de la oficina que se presta, identificado por su nombre. | equipos, prestamos | `Equipment` |
| Nombre del equipo | Texto que identifica al equipo; único sin distinguir mayúsculas ni espacios en los extremos. | equipos | `name` |
| Estado | Situación del equipo: `disponible`, `reservado` o `prestado`. | prestamos | `EquipmentStatus` |
| Solicitud | Petición de un empleado que deja un equipo reservado a su nombre hasta la entrega. | prestamos | `Request` |
| Reserva | Situación de un equipo pedido que IT aún no ha entregado. | prestamos | `Reservation` |
| Préstamo | Periodo en que una persona tiene un equipo, desde la entrega o el préstamo en el mostrador hasta la devolución. | prestamos | `Loan` |
| Préstamo activo | Reserva o préstamo no devuelto de un equipo; como mucho uno por equipo. | prestamos | `ActiveLoan` |
| Entrega | Paso de una reserva a préstamo cuando IT da el equipo. | prestamos | `Handover` |
| Préstamo en el mostrador | Préstamo que IT hace directamente a una persona, sin solicitud. | prestamos | `CounterLoan` |
| Devolución | Momento en que IT apunta que el equipo vuelve y queda disponible. | prestamos | `Return` |
| Fecha de devolución | Día, en formato AAAA-MM-DD, en que la persona devolverá el equipo. | prestamos | `returnDate` |
| Préstamo vencido | Préstamo con fecha de devolución anterior a hoy en Madrid. | prestamos | `OverdueLoan` |
| Historial | Lista de las reservas y préstamos de un equipo. | prestamos | `History` |
| Persona | Correo de quien tiene o pide el equipo. | prestamos | `person` |
| Empleado | Persona que entra con su cuenta de Google de la empresa. | equipos, prestamos | `Employee` |
| IT | Cuenta cuyo correo está en `CORREOS_IT`; hace las operaciones de IT. | equipos, prestamos | `ItStaff` |
