# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-02
Característica: Pedir un equipo libre
  Como empleado, quiero pedir un equipo disponible indicando la fecha en que lo devolveré, para tenerlo apartado a mi nombre hasta que IT me lo entregue, sin escribir correos.

  @HU-SOL-02-1 @positivo
  Escenario: HU-SOL-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y la empleada ana.perez@empresa.com
    Cuando lo pide con devolución 2099-11-20
    Entonces recibe 201 y el equipo queda reservado con persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-SOL-02-2 @negativo
  Escenario: HU-SOL-02 criterio 2 (negativo)
    Dado el equipo «Portátil 07» ya reservado
    Cuando otra empleada lo pide con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-SOL-02-3 @negativo
  Escenario: HU-SOL-02 criterio 3 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando una empleada lo pide sin fecha de devolución
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}

  @HU-SOL-02-4 @negativo
  Escenario: HU-SOL-02 criterio 4 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando una empleada lo pide con devolución 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-SOL-02-5 @negativo
  Escenario: HU-SOL-02 criterio 5 (negativo)
    Dado el equipo «Portátil 07» disponible y hoy 2026-12-11 en Madrid
    Cuando una empleada lo pide con devolución 2026-12-10
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-SOL-02-6 @negativo
  Escenario: HU-SOL-02 criterio 6 (negativo)
    Dado el equipo «Portátil 07» disponible y dos empleadas que lo piden en el mismo instante
    Cuando llegan las dos solicitudes a la vez
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}
