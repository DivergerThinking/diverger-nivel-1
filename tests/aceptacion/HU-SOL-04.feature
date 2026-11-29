# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-04
Característica: Impedir que un equipo se reserve o se preste dos veces
  Como empleado, quiero recibir un rechazo cuando otra persona se queda con el equipo en el mismo momento, para no esperar un equipo que ya tiene otra persona.

  @HU-SOL-04-1 @positivo
  Escenario: HU-SOL-04 criterio 1 (positivo)
    Dado el equipo «Portátil 07» con estado `disponible` y las solicitudes de «lucia.gomez@empresa.com» y de «marcos.ruiz@empresa.com» para «Portátil 07», las dos con devolución «2099-11-20»
    Cuando las dos solicitudes llegan a la vez
    Entonces una recibe 201 y la otra 409 con «El equipo no está disponible», y «Portátil 07» queda reservado a nombre de una sola de las dos personas

  @HU-SOL-04-2 @positivo
  Escenario: HU-SOL-04 criterio 2 (positivo)
    Dado el equipo «Monitor 03» con estado `disponible`, la solicitud de «lucia.gomez@empresa.com» para «Monitor 03» y el préstamo en el mostrador de «Monitor 03» a «ana.perez@empresa.com», las dos con devolución «2099-11-20»
    Cuando la solicitud y el préstamo en el mostrador llegan a la vez
    Entonces una recibe 201 y la otra 409 con «El equipo no está disponible», y la lista de equipos muestra «Monitor 03» con una sola persona

  @HU-SOL-04-3 @negativo
  Escenario: HU-SOL-04 criterio 3 (negativo)
    Dado el equipo «Monitor 03» con estado `reservado` a nombre de «lucia.gomez@empresa.com» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando presta «Monitor 03» en el mostrador a «ana.perez@empresa.com» con la fecha de devolución «2099-11-20»
    Entonces recibe 409 con «El equipo no está disponible» y «Monitor 03» sigue reservado a nombre de «lucia.gomez@empresa.com»
