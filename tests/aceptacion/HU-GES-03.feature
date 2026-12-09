# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-GES-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar un equipo disponible a una persona con su fecha de devolución, para apuntar en la aplicación los préstamos del mostrador, también los que se registran con retraso.

  @HU-GES-03-1 @positivo
  Escenario: HU-GES-03 criterio 1 (positivo)
    Dado un técnico de IT, hoy 2026-12-09 en Madrid y «Monitor 02» disponible
    Cuando lo presta a luis.gomez@empresa.com con devolución 2026-12-01
    Entonces recibe 201 y el equipo queda prestado a luis.gomez@empresa.com con devolución 2026-12-01

  @HU-GES-03-2 @negativo
  Escenario: HU-GES-03 criterio 2 (negativo)
    Dado un técnico de IT y «Monitor 02» reservado
    Cuando lo presta a luis.gomez@empresa.com con devolución 2099-11-20
    Entonces recibe 409 con «El equipo no está disponible»

  @HU-GES-03-3 @negativo
  Escenario: HU-GES-03 criterio 3 (negativo)
    Dado un técnico de IT y «Monitor 02» disponible
    Cuando lo presta sin indicar la persona
    Entonces recibe 400 con «Faltan la persona o la fecha de devolución»

  @HU-GES-03-4 @negativo
  Escenario: HU-GES-03 criterio 4 (negativo)
    Dado un técnico de IT y «Monitor 02» disponible
    Cuando lo presta a luis.gomez@empresa.com con devolución 2026-02-30
    Entonces recibe 400 con «La fecha de devolución no es válida»

  @HU-GES-03-5 @negativo
  Escenario: HU-GES-03 criterio 5 (negativo)
    Dado un técnico de IT
    Cuando presta el equipo con id «no-existe» a luis.gomez@empresa.com con devolución 2099-11-20
    Entonces recibe 404 con «No existe el equipo»

  @HU-GES-03-6 @negativo
  Escenario: HU-GES-03 criterio 6 (negativo)
    Dado «Monitor 02» disponible, una solicitud de un empleado y un préstamo del técnico de IT en el mismo instante
    Cuando llegan las dos peticiones a la vez
    Entonces una recibe 201 y la otra 409 con «El equipo no está disponible»
