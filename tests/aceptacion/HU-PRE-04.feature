# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a estar libre para el siguiente empleado.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado el «Portátil 07» prestado a ana.perez@empresa.com
    Cuando un técnico de IT envía POST /api/equipos/{id}/devolucion
    Entonces recibe 200 con el equipo en estado disponible, sin persona ni devolución

  @HU-PRE-04-2 @negativo
  Escenario: HU-PRE-04 criterio 2 (negativo)
    Dado el «Portátil 07» reservado y aún no entregado
    Cuando un técnico de IT envía la devolución
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado ningún equipo con el id indicado
    Cuando un técnico de IT envía la devolución
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-04-4 @negativo
  Escenario: HU-PRE-04 criterio 4 (negativo)
    Dado el «Portátil 07» prestado a ana.perez@empresa.com
    Cuando ana.perez@empresa.com, que no está en CORREOS_IT, envía la devolución
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue prestado
