# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Prestar un equipo en el mostrador
  Como responsable de IT, quiero prestar un equipo disponible a quien viene al mostrador, con su fecha de devolución, para registrar también los préstamos que no pasan por una solicitud, aunque los apunte con retraso.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado una cuenta de IT y el «Monitor 03» disponible
    Cuando envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-20"}
    Entonces recibe 201 con el equipo en estado prestado, persona ana.perez@empresa.com y devolucion 2026-12-20

  @HU-PRE-04-2 @positivo
  Escenario: HU-PRE-04 criterio 2 (positivo)
    Dado el 2026-12-06 en Madrid, una cuenta de IT y el «Monitor 03» disponible
    Cuando lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-01"}
    Entonces recibe 201 con el equipo en estado prestado y devolucion 2026-12-01

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado una cuenta de IT y el «Monitor 03» disponible
    Cuando lo presta con {"devolucion": "2026-12-20"}
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-04-4 @negativo
  Escenario: HU-PRE-04 criterio 4 (negativo)
    Dado una cuenta de IT y el «Monitor 03» disponible
    Cuando lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-04-5 @negativo
  Escenario: HU-PRE-04 criterio 5 (negativo)
    Dado una cuenta de IT y el «Monitor 03» prestado a luis.gomez@empresa.com
    Cuando lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}
