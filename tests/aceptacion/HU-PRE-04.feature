# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a estar disponible para el siguiente empleado.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado el «Monitor 03» prestado a luis.gil@empresa.com
    Cuando el técnico de IT apunta su devolución
    Entonces recibe 200 y el equipo queda disponible sin persona ni fecha de devolución

  @HU-PRE-04-2 @negativo
  Escenario: HU-PRE-04 criterio 2 (negativo)
    Dado el «Monitor 03» reservado a luis.gil@empresa.com
    Cuando el técnico de IT apunta su devolución
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT apunta su devolución
    Entonces recibe 404 con {"error": "No existe el equipo"}
