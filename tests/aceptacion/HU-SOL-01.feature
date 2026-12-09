# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-01
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo disponible indicando la fecha en que lo devolveré, para tenerlo apartado a mi nombre sin escribir un correo a IT.

  @HU-SOL-01-1 @positivo
  Escenario: HU-SOL-01 criterio 1 (positivo)
    Dado el «Portátil 07» disponible
    Cuando el empleado luis.garcia@empresa.com pide POST /api/equipos/{id}/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en "estado": "reservado", "persona": "luis.garcia@empresa.com" y "devolucion": "2099-11-20"

  @HU-SOL-01-2 @negativo
  Escenario: HU-SOL-01 criterio 2 (negativo)
    Dado el «Portátil 07» reservado a ana.perez@empresa.com
    Cuando el empleado luis.garcia@empresa.com pide la solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-SOL-01-3 @negativo
  Escenario: HU-SOL-01 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el empleado pide POST /api/equipos/no-existe/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
