# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo libre
  Como empleado, quiero pedir un equipo disponible indicando la fecha en que lo devolveré, para tenerlo apartado a mi nombre hasta que IT me lo entregue, sin escribir correos.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el 2026-12-06 en Madrid, la empleada ana.perez@empresa.com y el «Portátil 07» disponible
    Cuando envía POST /api/equipos/{id}/solicitud con {"devolucion": "2026-12-20"}
    Entonces recibe 201 con el equipo en estado reservado, persona ana.perez@empresa.com y devolucion 2026-12-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el «Portátil 07» reservado por luis.gomez@empresa.com
    Cuando ana.perez@empresa.com lo pide con {"devolucion": "2026-12-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un empleado envía POST /api/equipos/no-existe/solicitud con {"devolucion": "2026-12-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
