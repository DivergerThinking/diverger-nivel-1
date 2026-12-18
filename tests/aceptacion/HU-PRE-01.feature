# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo disponible indicando la fecha en que lo devolveré, para tenerlo reservado a mi nombre y que nadie más se lo lleve.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y la empleada ana.lopez@empresa.com
    Cuando lo pide con devolución 2099-11-20
    Entonces recibe 201 y el equipo queda reservado a ana.lopez@empresa.com con devolución 2099-11-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el «Portátil 07» reservado a luis.gil@empresa.com
    Cuando la empleada ana.lopez@empresa.com lo pide con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado hoy es 2026-12-18 en Madrid y el «Portátil 07» disponible
    Cuando la empleada lo pide con devolución 2026-12-17
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado el «Portátil 07» disponible
    Cuando la empleada lo pide con devolución 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-01-5 @negativo
  Escenario: HU-PRE-01 criterio 5 (negativo)
    Dado el «Portátil 07» disponible y dos empleadas que lo piden en el mismo instante
    Cuando llegan las dos solicitudes a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-6 @negativo
  Escenario: HU-PRE-01 criterio 6 (negativo)
    Dado el «Portátil 07» disponible
    Cuando la empleada lo pide sin fecha de devolución
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}

  @HU-PRE-01-7 @negativo
  Escenario: HU-PRE-01 criterio 7 (negativo)
    Dado el «Portátil 07» disponible
    Cuando la empleada lo pide con devolución «20/11/2099»
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-01-8 @negativo
  Escenario: HU-PRE-01 criterio 8 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando la empleada lo pide con devolución 2099-11-20
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-01-9 @positivo
  Escenario: HU-PRE-01 criterio 9 (positivo)
    Dado el «Portátil 07» disponible y la cuenta de servicio inventario@empresa.com, que está en CORREOS_IT
    Cuando lo pide con devolución 2099-11-20
    Entonces recibe 201 y el equipo queda reservado a inventario@empresa.com
