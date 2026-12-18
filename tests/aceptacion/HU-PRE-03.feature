# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar un equipo disponible a quien viene al mostrador, para que también esos préstamos pasen por la aplicación aunque se apunten con retraso.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el «Monitor 03» disponible
    Cuando el técnico de IT lo presta a luis.gil@empresa.com con devolución 2099-11-20
    Entonces recibe 201 y el equipo queda prestado a luis.gil@empresa.com con devolución 2099-11-20

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado hoy es 2026-12-18 en Madrid y el «Monitor 03» disponible
    Cuando el técnico de IT lo presta a luis.gil@empresa.com con devolución 2026-12-10
    Entonces recibe 201 y el préstamo aparece entre los vencidos

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el «Monitor 03» disponible
    Cuando el técnico de IT lo presta sin indicar la persona
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el «Monitor 03» disponible, una solicitud de un empleado y un préstamo en el mostrador en el mismo instante
    Cuando llegan las dos peticiones a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado el «Monitor 03» reservado a ana.lopez@empresa.com
    Cuando el técnico de IT lo presta a luis.gil@empresa.com con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado el «Monitor 03» disponible
    Cuando el técnico de IT lo presta a luis.gil@empresa.com con devolución 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT lo presta a luis.gil@empresa.com con devolución 2099-11-20
    Entonces recibe 404 con {"error": "No existe el equipo"}
