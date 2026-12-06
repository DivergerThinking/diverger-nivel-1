# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo libre indicando la fecha en que lo devolveré, para tenerlo apartado a mi nombre y que nadie más se lo lleve antes de recogerlo.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com envía POST /api/equipos/{id}/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado «reservado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el equipo «Portátil 07» reservado por luis.gomez@empresa.com
    Cuando la empleada ana.perez@empresa.com envía POST /api/equipos/{id}/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado el equipo «Portátil 07» disponible y dos solicitudes de ana.perez@empresa.com y luis.gomez@empresa.com con {"devolucion": "2099-11-20"}
    Cuando las dos solicitudes se envían a la vez a POST /api/equipos/{id}/solicitud
    Entonces una recibe 201, la otra recibe 409 con {"error": "El equipo no está disponible"} y GET /api/equipos muestra «Portátil 07» reservado a una sola persona

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando la empleada envía POST /api/equipos/no-existe/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
