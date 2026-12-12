# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo libre
  Como empleado, quiero pedir un equipo disponible indicando la fecha en que lo devolveré, para tenerlo reservado a mi nombre sin escribir a IT.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible
    Cuando ana.perez@empresa.com lo pide con devolución 2099-11-20
    Entonces recibe 201 con el equipo reservado, persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando ana.perez@empresa.com lo pide sin fecha de devolución
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando ana.perez@empresa.com pide el equipo «no-existe» con devolución 2099-11-20
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando ana.perez@empresa.com lo pide con devolución 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-01-5 @negativo
  Escenario: HU-PRE-01 criterio 5 (negativo)
    Dado hoy es el 2026-12-12 en Madrid y el equipo «Portátil 07» disponible
    Cuando ana.perez@empresa.com lo pide con devolución 2026-12-11
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-PRE-01-6 @negativo
  Escenario: HU-PRE-01 criterio 6 (negativo)
    Dado el equipo «Portátil 07» reservado a luis.gomez@empresa.com
    Cuando ana.perez@empresa.com lo pide con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-7 @negativo
  Escenario: HU-PRE-01 criterio 7 (negativo)
    Dado el equipo «Portátil 07» disponible y dos peticiones simultáneas de ana.perez@empresa.com y luis.gomez@empresa.com
    Cuando llegan las dos a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}
