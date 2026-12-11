# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo libre indicando la fecha en que lo devolveré, para tener el equipo reservado a mi nombre sin escribir a IT.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com envía POST /api/equipos/{id}/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado reservado, persona ana.perez@empresa.com y devolucion 2099-11-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el «Portátil 07» reservado a luis.gomez@empresa.com
    Cuando la empleada ana.perez@empresa.com lo pide con devolucion 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando la empleada ana.perez@empresa.com envía POST /api/equipos/no-existe/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado el «Portátil 07» disponible y dos empleados que lo piden en el mismo momento
    Cuando llegan las dos solicitudes a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}
