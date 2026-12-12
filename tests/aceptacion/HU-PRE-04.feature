# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a estar libre para otro empleado.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado el equipo «Proyector 02» prestado a ana.perez@empresa.com
    Cuando el técnico de IT apunta su devolución
    Entonces recibe 200 con el equipo disponible, sin persona ni devolución

  @HU-PRE-04-2 @negativo
  Escenario: HU-PRE-04 criterio 2 (negativo)
    Dado el equipo «Proyector 02» reservado a ana.perez@empresa.com
    Cuando el técnico de IT apunta su devolución
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT apunta la devolución del equipo «no-existe»
    Entonces recibe 404 con {"error": "No existe el equipo"}
