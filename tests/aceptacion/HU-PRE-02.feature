# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero entregar al empleado el equipo que tiene reservado, para que conste como prestado con la misma persona y fecha sin volver a apuntarlas.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado el «Portátil 07» reservado a ana.lopez@empresa.com con devolución 2099-11-20
    Cuando el técnico de IT lo entrega
    Entonces recibe 200 y el equipo queda prestado a ana.lopez@empresa.com con devolución 2099-11-20

  @HU-PRE-02-2 @negativo
  Escenario: HU-PRE-02 criterio 2 (negativo)
    Dado el «Portátil 07» disponible
    Cuando el técnico de IT lo entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-PRE-02-3 @negativo
  Escenario: HU-PRE-02 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT lo entrega
    Entonces recibe 404 con {"error": "No existe el equipo"}
