# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un empleado ha devuelto el equipo, para que vuelva a estar libre para el siguiente.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado el «Portátil 07» prestado a ana.perez@empresa.com
    Cuando un técnico de IT apunta su devolución
    Entonces recibe 200 con el equipo en estado «disponible» sin persona ni devolución

  @HU-PRE-04-2 @negativo
  Escenario: HU-PRE-04 criterio 2 (negativo)
    Dado el «Portátil 07» reservado y aún no entregado
    Cuando un técnico de IT apunta su devolución
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado un id de equipo que no existe
    Cuando un técnico de IT apunta su devolución
    Entonces recibe 404 con {"error": "No existe el equipo"}
