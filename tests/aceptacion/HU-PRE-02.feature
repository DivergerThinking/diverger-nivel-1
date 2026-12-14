# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero entregar al empleado el equipo que reservó, para que conste como prestado con la fecha que él eligió.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado el «Portátil 07» reservado por ana.perez@empresa.com hasta el 2099-11-20
    Cuando un técnico de IT lo entrega
    Entonces recibe 200 con el equipo en estado «prestado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-02-2 @negativo
  Escenario: HU-PRE-02 criterio 2 (negativo)
    Dado el «Monitor 02» disponible
    Cuando un técnico de IT lo entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-PRE-02-3 @negativo
  Escenario: HU-PRE-02 criterio 3 (negativo)
    Dado un id de equipo que no existe
    Cuando un técnico de IT lo entrega
    Entonces recibe 404 con {"error": "No existe el equipo"}
