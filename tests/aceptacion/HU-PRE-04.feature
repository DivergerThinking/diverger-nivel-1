# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a estar disponible para otro empleado.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado el equipo «Portátil 07» prestado a ana.perez@empresa.com con devolución 2099-11-20
    Cuando un técnico de IT apunta su devolución
    Entonces recibe 200 con el equipo disponible, sin persona ni fecha de devolución

  @HU-PRE-04-2 @negativo
  Escenario: HU-PRE-04 criterio 2 (negativo)
    Dado el equipo «Portátil 07» reservado a ana.perez@empresa.com
    Cuando un técnico de IT apunta su devolución
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT apunta la devolución del equipo «no-existe»
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-04-4 @negativo
  Escenario: HU-PRE-04 criterio 4 (negativo)
    Dado el equipo «Portátil 07» prestado a ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando ana.perez@empresa.com intenta apuntar su devolución
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue prestado
