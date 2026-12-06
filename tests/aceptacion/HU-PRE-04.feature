# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a aparecer libre para el siguiente empleado.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado el equipo «Monitor 03» prestado a luis.gomez@empresa.com hasta el 2099-11-20
    Cuando IT envía POST /api/equipos/{id}/devolucion
    Entonces recibe 200 con el equipo en estado «disponible», sin persona ni devolución

  @HU-PRE-04-2 @negativo
  Escenario: HU-PRE-04 criterio 2 (negativo)
    Dado el equipo «Monitor 03» reservado por luis.gomez@empresa.com
    Cuando IT envía POST /api/equipos/{id}/devolucion
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado el equipo «Monitor 03» prestado a luis.gomez@empresa.com
    Cuando el propio luis.gomez@empresa.com, que no está en CORREOS_IT, envía POST /api/equipos/{id}/devolucion
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue prestado

  @HU-PRE-04-4 @negativo
  Escenario: HU-PRE-04 criterio 4 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando IT envía POST /api/equipos/no-existe/devolucion
    Entonces recibe 404 con {"error": "No existe el equipo"}
