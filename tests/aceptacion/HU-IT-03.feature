# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-IT-03
Característica: Prestar un equipo en el mostrador
  Como responsable de IT, quiero prestar directamente un equipo disponible a quien viene al mostrador, para apuntar al momento los préstamos que no pasan por una solicitud, también los que registro con retraso.

  @HU-IT-03-1 @positivo
  Escenario: HU-IT-03 criterio 1 (positivo)
    Dado el «Monitor 03» disponible
    Cuando IT lo presta a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 201 y el equipo queda prestado a ana.perez@empresa.com con devolución 2099-11-20

  @HU-IT-03-2 @positivo
  Escenario: HU-IT-03 criterio 2 (positivo)
    Dado el «Monitor 03» disponible y hoy 2026-12-11 en Madrid
    Cuando IT lo presta a ana.perez@empresa.com con devolución 2026-12-01
    Entonces recibe 201 y el equipo queda prestado a ana.perez@empresa.com con devolución 2026-12-01

  @HU-IT-03-3 @negativo
  Escenario: HU-IT-03 criterio 3 (negativo)
    Dado el «Monitor 03» disponible
    Cuando IT lo presta a ana.perez@empresa.com con devolución 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-IT-03-4 @negativo
  Escenario: HU-IT-03 criterio 4 (negativo)
    Dado el «Monitor 03» disponible, una empleada que lo pide e IT que lo presta en el mostrador en el mismo instante
    Cuando llegan la solicitud y el préstamo a la vez
    Entonces una de las dos peticiones sale bien y la otra recibe 409 con {"error": "El equipo no está disponible"}

  @HU-IT-03-5 @negativo
  Escenario: HU-IT-03 criterio 5 (negativo)
    Dado el «Monitor 03» reservado por luis.gomez@empresa.com
    Cuando IT lo presta a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-IT-03-6 @negativo
  Escenario: HU-IT-03 criterio 6 (negativo)
    Dado el «Monitor 03» disponible
    Cuando IT lo presta sin indicar la persona
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}
