# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar directamente un equipo disponible a quien viene al mostrador, para que también los préstamos en persona queden registrados, aunque los apunte con retraso.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el equipo «Proyector 01» disponible
    Cuando un técnico de IT envía POST /api/equipos/{id}/prestamo con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado «prestado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado hoy es 2026-12-13 en Madrid y el equipo «Proyector 01» disponible
    Cuando un técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2026-12-01"}
    Entonces recibe 201 con el equipo prestado con devolución 2026-12-01

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el equipo «Proyector 01» disponible
    Cuando un técnico de IT envía el préstamo con {"devolucion": "2099-11-20"}
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el equipo «Proyector 01» disponible
    Cuando un técnico de IT envía el préstamo con {"persona": "ana.perez@empresa.com", "devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado el equipo «Portátil 07» reservado por luis.gomez@empresa.com
    Cuando un técnico de IT lo presta con {"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}
