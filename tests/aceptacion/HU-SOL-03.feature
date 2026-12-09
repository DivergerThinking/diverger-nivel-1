# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-03
Característica: Validar la fecha de devolución al pedir
  Como empleado, quiero indicar una fecha de devolución válida al pedir un equipo, para que IT no reciba reservas con fechas imposibles o ya pasadas.

  @HU-SOL-03-1 @positivo
  Escenario: HU-SOL-03 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y hoy 2026-12-09 en Madrid
    Cuando la empleada lo pide con devolución 2026-12-20
    Entonces recibe 201 con devolución 2026-12-20

  @HU-SOL-03-2 @negativo
  Escenario: HU-SOL-03 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible y hoy 2026-12-09 en Madrid
    Cuando la empleada lo pide con devolución 2026-12-08
    Entonces recibe 400 con «La fecha de devolución ya ha pasado»

  @HU-SOL-03-3 @negativo
  Escenario: HU-SOL-03 criterio 3 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada lo pide con devolución 2026-02-30
    Entonces recibe 400 con «La fecha de devolución no es válida»

  @HU-SOL-03-4 @negativo
  Escenario: HU-SOL-03 criterio 4 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada lo pide sin fecha de devolución
    Entonces recibe 400 con «Falta la fecha de devolución»
