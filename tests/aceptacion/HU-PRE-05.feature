# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-05
Característica: Evitar que un equipo se preste dos veces a la vez
  Como equipo, quiero garantizar que un equipo no se reserve ni se preste dos veces con peticiones simultáneas, para que ningún equipo quede a nombre de dos personas, como pide la métrica de éxito del cliente.

  @HU-PRE-05-1 @positivo
  Escenario: HU-PRE-05 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y dos solicitudes de ana.perez@empresa.com y luis.gomez@empresa.com con devolución 2099-11-20
    Cuando las dos solicitudes llegan simultáneamente
    Entonces exactamente una respuesta es 201 con el equipo reservado y GET /api/equipos muestra «Portátil 07» a nombre de esa persona

  @HU-PRE-05-2 @negativo
  Escenario: HU-PRE-05 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible, una solicitud de ana.perez@empresa.com y un préstamo en el mostrador a luis.gomez@empresa.com
    Cuando las dos peticiones llegan simultáneamente
    Entonces la petición que no sale bien recibe 409 con {"error": "El equipo no está disponible"} y GET /api/equipos muestra «Portátil 07» a nombre de una sola persona
