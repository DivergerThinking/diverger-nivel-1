# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar directamente un equipo disponible a quien viene al mostrador, para que también los préstamos sin solicitud queden registrados.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado prestado, persona ana.perez@empresa.com y devolucion 2099-11-20

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado el «Monitor 03» disponible y en Madrid es 2026-12-11
    Cuando un técnico de IT lo presta a ana.perez@empresa.com con devolucion 2026-12-01
    Entonces recibe 201 y el préstamo aparece en GET /api/prestamos/vencidos

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT lo presta con {"devolucion": "2099-11-20"} sin persona
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT lo presta a ana.perez@empresa.com sin devolucion
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT lo presta a ana.perez@empresa.com con devolucion 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT envía POST /api/equipos/no-existe/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado el «Monitor 03» reservado a luis.gomez@empresa.com
    Cuando un técnico de IT lo presta a ana.perez@empresa.com con devolucion 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-8 @negativo
  Escenario: HU-PRE-03 criterio 8 (negativo)
    Dado el «Monitor 03» disponible, una solicitud de ana.perez@empresa.com y un préstamo de mostrador a luis.gomez@empresa.com
    Cuando llegan las dos peticiones a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}
