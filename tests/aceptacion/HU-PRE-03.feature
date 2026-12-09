# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar un equipo disponible a quien viene al mostrador, para no perder los préstamos que se hacen en el mostrador sin solicitud previa.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado prestado, persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado el «Monitor 03» disponible y hoy 2026-12-09 en Madrid
    Cuando un técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-01"}
    Entonces recibe 201 y el préstamo aparece ya entre los vencidos

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el «Monitor 03» reservado a luis.gomez@empresa.com
    Cuando un técnico de IT lo presta a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el «Monitor 03» disponible, una solicitud de un empleado y un préstamo de IT que llegan a la vez
    Cuando la API procesa las dos peticiones
    Entonces una sale bien y la otra recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT envía el préstamo con {"devolucion": "2099-11-20"} sin persona
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado el «Monitor 03» disponible
    Cuando un técnico de IT envía el préstamo con {"persona": "ana.perez@empresa.com", "devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado ningún equipo con el id indicado
    Cuando un técnico de IT envía el préstamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-03-8 @negativo
  Escenario: HU-PRE-03 criterio 8 (negativo)
    Dado el «Monitor 03» disponible
    Cuando la empleada ana.perez@empresa.com, que no está en CORREOS_IT, envía el préstamo
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
