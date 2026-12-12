# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como responsable de IT, quiero prestar un equipo disponible a quien viene al mostrador, para que todos los préstamos consten en la aplicación aunque se hagan sin solicitud.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el «Monitor 03» disponible
    Cuando un responsable de IT envía POST /api/equipos/{id}/prestamo con {"persona": "empleado2@empresa.com", "devolucion": "2026-12-20"}
    Entonces recibe 201 con el equipo en estado prestado, persona empleado2@empresa.com y devolución 2026-12-20

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado el «Monitor 03» disponible y hoy 2026-12-12 en Madrid
    Cuando un responsable de IT lo presta con {"persona": "empleado2@empresa.com", "devolucion": "2026-12-10"}
    Entonces recibe 201 y el «Monitor 03» aparece en GET /api/prestamos/vencidos

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el «Monitor 03» reservado a empleado1@empresa.com
    Cuando un responsable de IT lo presta con {"persona": "empleado2@empresa.com", "devolucion": "2026-12-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un responsable de IT lo presta con {"devolucion": "2026-12-20"}
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un responsable de IT lo presta con {"persona": "empleado2@empresa.com", "devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado ningún equipo con el id "no-existe"
    Cuando un responsable de IT envía POST /api/equipos/no-existe/prestamo con {"persona": "empleado2@empresa.com", "devolucion": "2026-12-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado el «Monitor 03» disponible, una solicitud de empleado1@empresa.com y un préstamo en el mostrador a empleado2@empresa.com
    Cuando llegan las dos peticiones a la vez
    Entonces exactamente una recibe 201, la otra recibe 409 con {"error": "El equipo no está disponible"} y el equipo queda a nombre de una sola persona
