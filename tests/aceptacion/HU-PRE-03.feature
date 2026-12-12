# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar un equipo disponible a quien viene al mostrador, para que también esos préstamos pasen por la aplicación.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el equipo «Proyector 02» disponible
    Cuando el técnico de IT lo presta a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 201 con el equipo prestado, persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado hoy es el 2026-12-12 en Madrid y el equipo «Proyector 02» disponible
    Cuando el técnico de IT lo presta a ana.perez@empresa.com con devolución 2026-12-01
    Entonces recibe 201 y el préstamo aparece entre los vencidos

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el equipo «Proyector 02» disponible
    Cuando el técnico de IT lo presta sin indicar la persona
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el equipo «Proyector 02» reservado a luis.gomez@empresa.com
    Cuando el técnico de IT lo presta a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado el equipo «Proyector 02» disponible
    Cuando el técnico de IT lo presta a ana.perez@empresa.com con devolución 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT presta el equipo «no-existe» a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado el equipo «Proyector 02» disponible, una solicitud de luis.gomez@empresa.com y un préstamo en el mostrador a ana.perez@empresa.com
    Cuando llegan las dos peticiones a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}
