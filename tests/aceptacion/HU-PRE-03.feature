# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar directamente un equipo a quien viene al mostrador, para atenderle en el momento sin que haga una solicitud.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado hoy es 2026-12-14 en Madrid y el «Portátil 07» disponible
    Cuando un técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-10"}
    Entonces recibe 201 con el equipo en estado «prestado», persona ana.perez@empresa.com y devolución 2026-12-10

  @HU-PRE-03-2 @negativo
  Escenario: HU-PRE-03 criterio 2 (negativo)
    Dado el «Portátil 07» reservado por luis.gomez@empresa.com
    Cuando un técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un técnico de IT lo presta con {"devolucion": "2099-11-20"}
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado un id de equipo que no existe
    Cuando un técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado el «Portátil 07» disponible, una solicitud de una empleada y un préstamo de IT en el mismo momento
    Cuando llegan las dos peticiones a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}
