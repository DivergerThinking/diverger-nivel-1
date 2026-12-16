# Glosario

| Término | Definición | Contexto | En el código |
|---|---|---|---|
| Equipo | Aparato de la oficina que se presta, con un id y un nombre. | equipos | `Device` |
| Nombre normalizado | El nombre de un equipo en minúsculas y sin espacios al principio ni al final. Dos equipos no comparten nombre normalizado. | equipos | `normalizedName` |
| Cuenta de IT | Cuenta cuyo correo está en la variable de entorno `CORREOS_IT`. Puede hacer las operaciones de IT. | equipos | `itAccount` |
| Préstamo | Cada vez que una persona se queda un equipo, desde que lo pide o se lo prestan hasta que se apunta la devolución. | prestamos | `Loan` |
| Persona | Correo de quien tiene el equipo reservado o prestado. | prestamos | `persona` |
| Fecha de devolución | Día en que la persona devolverá el equipo, como texto `AAAA-MM-DD`. | prestamos | `devolucion` |
| Estado del préstamo | Reservado, prestado o devuelto. | prestamos | `LoanStatus` |
| Préstamo activo | El préstamo reservado o prestado de un equipo. Cada equipo tiene como mucho uno. | prestamos | `activeLoan` |
| Situación | Lo que se sabe de un equipo en este momento: su préstamo activo, si lo hay, y el número de su último préstamo. | prestamos | `DeviceSituation` |
| Estado del equipo | Disponible, reservado o prestado, según el préstamo activo. | prestamos | `DeviceStatus` |
| Solicitud | Un empleado pide un equipo disponible, que queda reservado a su nombre. | prestamos | `requestDevice` |
| Entrega | IT da un equipo reservado a quien lo pidió, y pasa a prestado. | prestamos | `handOverDevice` |
| Préstamo en el mostrador | IT presta directamente un equipo disponible a una persona. | prestamos | `lendDevice` |
| Devolución | IT apunta que un equipo prestado ha vuelto, y queda disponible. | prestamos | `returnDevice` |
| Préstamo vencido | Préstamo en estado prestado con una fecha de devolución anterior a hoy. | prestamos | `overdueLoan` |
| Historial | Los préstamos de un equipo, del más reciente al más antiguo. | prestamos | `loanHistory` |
| Hoy | El día actual en Madrid. | prestamos | `todayInMadrid` |
