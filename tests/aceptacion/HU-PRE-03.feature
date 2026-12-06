# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar directamente un equipo disponible a quien viene al mostrador, para que también los préstamos sin solicitud previa pasen por la aplicación.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el equipo «Proyector 02» disponible
    Cuando IT envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado «prestado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado el equipo «Proyector 02» disponible y hoy es 2026-12-06 en Madrid
    Cuando IT envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-01"}
    Entonces recibe 201 con el equipo prestado y el préstamo aparece en GET /api/prestamos/vencidos

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el equipo «Proyector 02» reservado por luis.gomez@empresa.com
    Cuando IT envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el equipo «Proyector 02» disponible, una solicitud de luis.gomez@empresa.com y un préstamo en el mostrador a ana.perez@empresa.com, ambos con devolución 2099-11-20
    Cuando las dos peticiones se envían a la vez
    Entonces una recibe 201, la otra recibe 409 con {"error": "El equipo no está disponible"} y GET /api/equipos muestra «Proyector 02» a nombre de una sola persona

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando IT envía POST /api/equipos/no-existe/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado el equipo «Proyector 02» disponible
    Cuando IT envía POST /api/equipos/{id}/prestamo con {"devolucion": "2099-11-20"}
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado el equipo «Proyector 02» disponible
    Cuando IT envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-8 @negativo
  Escenario: HU-PRE-03 criterio 8 (negativo)
    Dado el equipo «Proyector 02» disponible y la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue disponible
