# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-05
Característica: Validar la fecha de devolución al pedir un equipo
  Como empleado, quiero recibir un aviso cuando la fecha de devolución que indico no vale, para no dejar un equipo reservado con una fecha imposible o ya pasada.

  @HU-PRE-05-1 @positivo
  Escenario: HU-PRE-05 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y en Madrid es 2026-12-11
    Cuando la empleada ana.perez@empresa.com lo pide con devolucion 2026-12-11
    Entonces recibe 201 con el equipo en estado reservado y devolucion 2026-12-11

  @HU-PRE-05-2 @negativo
  Escenario: HU-PRE-05 criterio 2 (negativo)
    Dado el «Portátil 07» disponible y en Madrid es 2026-12-11
    Cuando la empleada ana.perez@empresa.com lo pide con devolucion 2026-12-10
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-PRE-05-3 @negativo
  Escenario: HU-PRE-05 criterio 3 (negativo)
    Dado el «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com lo pide con devolucion 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-05-4 @negativo
  Escenario: HU-PRE-05 criterio 4 (negativo)
    Dado el «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com lo pide sin devolucion
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}
