# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-01
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo libre indicando la fecha en que lo devolveré, para tenerlo reservado a mi nombre y no esperar el mismo portátil que otra persona.

  @HU-SOL-01-1 @positivo
  Escenario: HU-SOL-01 criterio 1 (positivo)
    Dado la empleada ana.perez@empresa.com y el equipo «Portátil 07» disponible
    Cuando envía POST /api/equipos/{id}/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado «reservado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-SOL-01-2 @negativo
  Escenario: HU-SOL-01 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando un empleado envía la solicitud con {"devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-SOL-01-3 @negativo
  Escenario: HU-SOL-01 criterio 3 (negativo)
    Dado hoy es 2026-12-09 en Madrid y el equipo «Portátil 07» disponible
    Cuando un empleado envía la solicitud con {"devolucion": "2026-12-08"}
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-SOL-01-4 @negativo
  Escenario: HU-SOL-01 criterio 4 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando un empleado envía la solicitud con {}
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}

  @HU-SOL-01-5 @negativo
  Escenario: HU-SOL-01 criterio 5 (negativo)
    Dado el equipo «Portátil 07» reservado a luis.gomez@empresa.com
    Cuando ana.perez@empresa.com envía la solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-SOL-01-6 @negativo
  Escenario: HU-SOL-01 criterio 6 (negativo)
    Dado el equipo «Portátil 07» disponible y dos empleados que envían su solicitud en el mismo instante
    Cuando llegan las dos peticiones a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}

  @HU-SOL-01-7 @negativo
  Escenario: HU-SOL-01 criterio 7 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un empleado envía POST /api/equipos/no-existe/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
