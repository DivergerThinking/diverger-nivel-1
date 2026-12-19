# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-06
Característica: Validar la fecha de devolución al pedir un equipo
  Como empleado, quiero indicar una fecha de devolución válida al pedir un equipo, para que IT sepa con certeza cuándo vuelve el equipo.

  @HU-PRE-06-1 @positivo
  Escenario: HU-PRE-06 criterio 1 (positivo)
    Dado hoy es 2026-12-19 en Madrid y el equipo «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com lo pide con devolución 2026-12-19
    Entonces recibe 201 con el equipo reservado y devolución 2026-12-19

  @HU-PRE-06-2 @negativo
  Escenario: HU-PRE-06 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com lo pide con devolución 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-06-3 @negativo
  Escenario: HU-PRE-06 criterio 3 (negativo)
    Dado hoy es 2026-12-19 en Madrid y el equipo «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com lo pide con devolución 2026-12-18
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-PRE-06-4 @negativo
  Escenario: HU-PRE-06 criterio 4 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com lo pide sin fecha de devolución
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}
