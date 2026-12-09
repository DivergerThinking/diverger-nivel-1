# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-02
Característica: Pedir un equipo libre
  Como empleado, quiero pedir un equipo disponible indicando la fecha de devolución, para tener el equipo reservado a mi nombre sin escribir a IT.

  @HU-SOL-02-1 @positivo
  Escenario: HU-SOL-02 criterio 1 (positivo)
    Dado la empleada ana.perez@empresa.com y el equipo «Portátil 07» disponible
    Cuando lo pide con devolución 2099-11-20
    Entonces recibe 201 y el equipo queda reservado con persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-SOL-02-2 @negativo
  Escenario: HU-SOL-02 criterio 2 (negativo)
    Dado el equipo «Portátil 07» reservado por otra persona
    Cuando la empleada lo pide con devolución 2099-11-20
    Entonces recibe 409 con «El equipo no está disponible»

  @HU-SOL-02-3 @negativo
  Escenario: HU-SOL-02 criterio 3 (negativo)
    Dado una empleada con sesión de Google
    Cuando pide el equipo con id «no-existe» con devolución 2099-11-20
    Entonces recibe 404 con «No existe el equipo»

  @HU-SOL-02-4 @negativo
  Escenario: HU-SOL-02 criterio 4 (negativo)
    Dado el equipo «Portátil 07» disponible y dos empleados que lo piden en el mismo instante
    Cuando llegan las dos solicitudes a la vez
    Entonces una recibe 201 y la otra 409 con «El equipo no está disponible»
