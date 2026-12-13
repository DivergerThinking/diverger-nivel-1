# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-05
Característica: Impedir que un equipo se preste dos veces a la vez
  Como empleado, quiero pedir un equipo disponible aunque otra persona lo pida a la vez, para no quedarme esperando un portátil que también se ha dado a otra persona.

  @HU-PRE-05-1 @positivo
  Escenario: HU-PRE-05 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y dos solicitudes simultáneas de ana.perez@empresa.com y luis.gomez@empresa.com con devolución 2099-11-20
    Cuando llegan las dos peticiones a POST /api/equipos/{id}/solicitud al mismo tiempo
    Entonces una recibe 201 con el equipo reservado a su nombre y la otra recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-05-2 @negativo
  Escenario: HU-PRE-05 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible, una solicitud de ana.perez@empresa.com y un préstamo en el mostrador a luis.gomez@empresa.com enviados a la vez
    Cuando llegan las dos peticiones al mismo tiempo
    Entonces una recibe 201, la otra recibe 409 con {"error": "El equipo no está disponible"} y el equipo queda a nombre de una sola persona
