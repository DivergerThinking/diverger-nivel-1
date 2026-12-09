# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar directamente un equipo disponible a quien viene al mostrador, para que todos los préstamos pasen por la aplicación aunque nadie los pida antes.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado el equipo «Monitor 03» disponible
    Cuando un técnico de IT envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado «prestado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-02-2 @positivo
  Escenario: HU-PRE-02 criterio 2 (positivo)
    Dado hoy es 2026-12-09 en Madrid y el equipo «Monitor 03» disponible
    Cuando un técnico de IT presta el equipo con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-01"}
    Entonces recibe 201 y el préstamo aparece en GET /api/prestamos/vencidos

  @HU-PRE-02-3 @negativo
  Escenario: HU-PRE-02 criterio 3 (negativo)
    Dado el equipo «Monitor 03» disponible
    Cuando un técnico de IT envía el préstamo con {"devolucion": "2099-11-20"}
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-02-4 @negativo
  Escenario: HU-PRE-02 criterio 4 (negativo)
    Dado el equipo «Monitor 03» disponible
    Cuando un técnico de IT envía el préstamo con {"persona": "ana.perez@empresa.com", "devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-02-5 @negativo
  Escenario: HU-PRE-02 criterio 5 (negativo)
    Dado el equipo «Monitor 03» reservado a luis.gomez@empresa.com
    Cuando un técnico de IT envía el préstamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-02-6 @negativo
  Escenario: HU-PRE-02 criterio 6 (negativo)
    Dado el equipo «Monitor 03» disponible y una solicitud de ana.perez@empresa.com y un préstamo de IT para luis.gomez@empresa.com enviados en el mismo instante
    Cuando llegan las dos peticiones a la vez
    Entonces exactamente una sale bien, la otra recibe 409 con {"error": "El equipo no está disponible"} y el equipo queda a nombre de una sola persona

  @HU-PRE-02-7 @negativo
  Escenario: HU-PRE-02 criterio 7 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT, y el equipo «Monitor 03» disponible
    Cuando envía el préstamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-PRE-02-8 @negativo
  Escenario: HU-PRE-02 criterio 8 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT envía POST /api/equipos/no-existe/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
