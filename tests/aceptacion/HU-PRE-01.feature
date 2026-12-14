# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo libre con la fecha en que lo devolveré, para tenerlo apartado a mi nombre sin esperar respuesta por correo.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y la empleada ana.perez@empresa.com
    Cuando pide el equipo con {"devolucion": "2099-11-20"}
    Entonces recibe 201 con el equipo en estado «reservado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el «Portátil 07» disponible
    Cuando una empleada lo pide con {"devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado hoy es 2026-12-14 en Madrid y el «Portátil 07» disponible
    Cuando una empleada lo pide con {"devolucion": "2026-12-13"}
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado el «Portátil 07» disponible y dos empleados que lo piden en el mismo momento
    Cuando llegan las dos solicitudes a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-5 @negativo
  Escenario: HU-PRE-01 criterio 5 (negativo)
    Dado el «Portátil 07» reservado por luis.gomez@empresa.com
    Cuando ana.perez@empresa.com lo pide con {"devolucion": "2099-11-20"}
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-6 @negativo
  Escenario: HU-PRE-01 criterio 6 (negativo)
    Dado el «Portátil 07» disponible
    Cuando una empleada lo pide con el cuerpo {}
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}

  @HU-PRE-01-7 @negativo
  Escenario: HU-PRE-01 criterio 7 (negativo)
    Dado un id de equipo que no existe
    Cuando una empleada lo pide con {"devolucion": "2099-11-20"}
    Entonces recibe 404 con {"error": "No existe el equipo"}
