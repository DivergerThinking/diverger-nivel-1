# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar directamente un equipo libre a quien viene al mostrador, para atenderle en el momento sin que tenga que pedirlo antes en la aplicación.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT lo presta a «ana.perez@empresa.com» con devolución «2099-11-20»
    Entonces recibe 201 con el equipo en estado «prestado», persona «ana.perez@empresa.com» y devolución «2099-11-20»

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado el «Monitor 03» disponible y hoy 26 de diciembre de 2026 en Madrid
    Cuando un técnico de IT lo presta a «ana.perez@empresa.com» con devolución «2026-12-20»
    Entonces recibe 201 y el «Monitor 03» aparece entre los préstamos vencidos

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT lo presta sin persona
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT lo presta con devolución «2026-02-30»
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado el «Monitor 03» disponible, con una solicitud de «luis.gomez@empresa.com» y un préstamo en el mostrador a «ana.perez@empresa.com», ambos con devolución «2099-11-20»
    Cuando llegan a la vez las dos peticiones
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}, y el equipo queda a nombre de una sola persona

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado el «Monitor 03» disponible y dos préstamos en el mostrador, a «ana.perez@empresa.com» y a «luis.gomez@empresa.com», con devolución «2099-11-20»
    Cuando llegan a la vez los dos préstamos
    Entonces uno recibe 201 y el otro 409 con {"error": "El equipo no está disponible"}, y el equipo queda a nombre de una sola persona

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado no existe ningún equipo con el id «no-existe»
    Cuando un técnico de IT lo presta a «ana.perez@empresa.com» con devolución «2099-11-20»
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-03-8 @negativo
  Escenario: HU-PRE-03 criterio 8 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT lo presta a «ana.perez@empresa.com» sin fecha de devolución
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-9 @negativo
  Escenario: HU-PRE-03 criterio 9 (negativo)
    Dado el «Monitor 03» reservado a «luis.gomez@empresa.com»
    Cuando un técnico de IT lo presta a «ana.perez@empresa.com» con devolución «2099-11-20»
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-10 @negativo
  Escenario: HU-PRE-03 criterio 10 (negativo)
    Dado el «Monitor 03» prestado a «luis.gomez@empresa.com»
    Cuando un técnico de IT lo presta a «ana.perez@empresa.com»
    Entonces recibe 409 con {"error": "El equipo no está disponible"}
