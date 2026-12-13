# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo libre
  Como empleado, quiero pedir un equipo disponible indicando la fecha en que lo devolveré, para tenerlo apartado a mi nombre hasta que IT me lo entregue, sin correos de por medio.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado la empleada ana.perez@empresa.com y el equipo «Portátil 07» disponible
    Cuando envía POST /api/equipos/{id}/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado «reservado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado hoy es 2026-12-13 en Madrid y el equipo «Portátil 07» disponible
    Cuando un empleado envía la solicitud con {"devolucion": "2026-12-12"}
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"} y el equipo sigue disponible

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando un empleado envía la solicitud con {"devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando un empleado envía la solicitud con el cuerpo {}
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}

  @HU-PRE-01-5 @negativo
  Escenario: HU-PRE-01 criterio 5 (negativo)
    Dado el equipo «Monitor 02» prestado a luis.gomez@empresa.com
    Cuando un empleado envía la solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-6 @negativo
  Escenario: HU-PRE-01 criterio 6 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un empleado envía POST /api/equipos/no-existe/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
