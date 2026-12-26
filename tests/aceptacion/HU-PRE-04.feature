# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a estar libre para otro empleado.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado el «Monitor 03» prestado a «ana.perez@empresa.com» con devolución «2099-11-20»
    Cuando un técnico de IT apunta su devolución
    Entonces recibe 200 con el equipo en estado «disponible», sin persona ni devolución

  @HU-PRE-04-2 @negativo
  Escenario: HU-PRE-04 criterio 2 (negativo)
    Dado el «Monitor 03» reservado a «ana.perez@empresa.com»
    Cuando un técnico de IT apunta su devolución
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado no existe ningún equipo con el id «no-existe»
    Cuando un técnico de IT apunta su devolución
    Entonces recibe 404 con {"error": "No existe el equipo"}
