# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-05
Característica: Validar la fecha de devolución al pedir un equipo
  Como empleado, quiero indicar una fecha de devolución válida al pedir un equipo, para no reservar un equipo con una fecha imposible o ya pasada.

  @HU-PRE-05-1 @positivo
  Escenario: HU-PRE-05 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y hoy es 2026-12-06 en Madrid
    Cuando la empleada ana.perez@empresa.com envía POST /api/equipos/{id}/solicitud con {"devolucion": "2026-12-06"}
    Entonces recibe 201 con el equipo reservado y devolución 2026-12-06

  @HU-PRE-05-2 @negativo
  Escenario: HU-PRE-05 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada envía POST /api/equipos/{id}/solicitud con {"devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-05-3 @negativo
  Escenario: HU-PRE-05 criterio 3 (negativo)
    Dado el equipo «Portátil 07» disponible y hoy es 2026-12-06 en Madrid
    Cuando la empleada envía POST /api/equipos/{id}/solicitud con {"devolucion": "2026-12-05"}
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-PRE-05-4 @negativo
  Escenario: HU-PRE-05 criterio 4 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada envía POST /api/equipos/{id}/solicitud con {}
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}
