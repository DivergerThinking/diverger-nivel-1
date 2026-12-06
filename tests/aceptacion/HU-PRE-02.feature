# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Impedir que un equipo se reserve o se preste dos veces
  Como empleado, quiero pedir un equipo disponible aunque otra persona lo pida en el mismo instante, para saber que, si mi solicitud sale bien, el equipo es mío y no me quedaré esperando un portátil que tiene otro compañero.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible
    Cuando ana.perez@empresa.com y luis.gomez@empresa.com envían a la vez POST /api/equipos/{id}/solicitud con {"devolucion": "2026-12-20"}
    Entonces exactamente una recibe 201, la otra recibe 409 con {"error": "El equipo no está disponible"} y GET /api/equipos muestra el equipo reservado a una sola persona

  @HU-PRE-02-2 @negativo
  Escenario: HU-PRE-02 criterio 2 (negativo)
    Dado el «Monitor 03» disponible y ana.perez@empresa.com enviando su solicitud
    Cuando IT envía en el mismo instante POST /api/equipos/{id}/prestamo para luis.gomez@empresa.com
    Entonces solo una de las dos operaciones recibe 201, la otra recibe 409 con {"error": "El equipo no está disponible"} y el equipo queda a nombre de una sola persona
