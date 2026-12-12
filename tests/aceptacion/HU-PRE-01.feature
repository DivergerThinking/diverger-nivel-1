# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo libre indicando la fecha en que lo devolveré, para no quedarme esperando un equipo que otra persona ya ha pedido.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el «Portátil 07» disponible, hoy 2026-12-12 en Madrid y una sesión de empleado1@empresa.com
    Cuando envía POST /api/equipos/{id}/solicitud con {"devolucion": "2026-12-20"}
    Entonces recibe 201 con el equipo en estado reservado, persona empleado1@empresa.com y devolución 2026-12-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el «Portátil 07» reservado a empleado2@empresa.com
    Cuando empleado1@empresa.com envía POST /api/equipos/{id}/solicitud con {"devolucion": "2026-12-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado el «Portátil 07» disponible y dos empleados que lo piden en el mismo momento
    Cuando llegan a la vez sus dos solicitudes con {"devolucion": "2026-12-20"}
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado ningún equipo con el id "no-existe"
    Cuando un empleado envía POST /api/equipos/no-existe/solicitud con {"devolucion": "2026-12-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
