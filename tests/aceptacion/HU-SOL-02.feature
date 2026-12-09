# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-02
Característica: Impedir que un equipo se reserve o preste dos veces
  Como empleado, quiero pedir un equipo disponible aunque otra persona lo pida a la vez, para no quedarme esperando un portátil que ya tiene otro.

  @HU-SOL-02-1 @positivo
  Escenario: HU-SOL-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible
    Cuando se envían en paralelo POST /api/equipos/{id}/solicitud de luis.garcia@empresa.com y de ana.perez@empresa.com con {"devolucion": "2099-11-20"}
    Entonces exactamente una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}, y GET /api/equipos muestra el equipo reservado a una sola persona

  @HU-SOL-02-2 @negativo
  Escenario: HU-SOL-02 criterio 2 (negativo)
    Dado el «Portátil 07» disponible
    Cuando se envían en paralelo la solicitud de luis.garcia@empresa.com y el préstamo en el mostrador de IT a ana.perez@empresa.com, ambos con devolución 2099-11-20
    Entonces exactamente una recibe respuesta correcta y la otra 409 con {"error": "El equipo no está disponible"}, y GET /api/equipos muestra el equipo a nombre de una sola persona
