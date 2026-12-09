# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-MOS-01
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar directamente un equipo disponible a quien viene al mostrador, para atenderle en el momento sin que tenga que hacer una solicitud.

  @HU-MOS-01-1 @positivo
  Escenario: HU-MOS-01 criterio 1 (positivo)
    Dado el «Portátil 07» disponible
    Cuando el técnico de IT pide POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en "estado": "prestado", "persona": "ana.perez@empresa.com" y "devolucion": "2099-11-20"

  @HU-MOS-01-2 @positivo
  Escenario: HU-MOS-01 criterio 2 (positivo)
    Dado hoy es 2026-12-09 en Madrid y el «Monitor 03» disponible
    Cuando el técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-01"}
    Entonces recibe 201 con el equipo prestado y el préstamo aparece en GET /api/prestamos/vencidos

  @HU-MOS-01-3 @negativo
  Escenario: HU-MOS-01 criterio 3 (negativo)
    Dado el «Portátil 07» disponible
    Cuando el técnico de IT lo presta con {"devolucion": "2099-11-20"}
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-MOS-01-4 @negativo
  Escenario: HU-MOS-01 criterio 4 (negativo)
    Dado el «Portátil 07» reservado a luis.garcia@empresa.com
    Cuando el técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-MOS-01-5 @negativo
  Escenario: HU-MOS-01 criterio 5 (negativo)
    Dado el «Portátil 07» disponible
    Cuando el técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-MOS-01-6 @negativo
  Escenario: HU-MOS-01 criterio 6 (negativo)
    Dado el «Portátil 07» disponible
    Cuando el técnico de IT lo presta con {"persona": "ana.perez@empresa.com"}
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-MOS-01-7 @negativo
  Escenario: HU-MOS-01 criterio 7 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT pide POST /api/equipos/no-existe/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
