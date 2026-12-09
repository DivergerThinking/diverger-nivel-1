# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-MOS-02
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a estar libre para el siguiente empleado.

  @HU-MOS-02-1 @positivo
  Escenario: HU-MOS-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado a ana.perez@empresa.com con devolución 2099-11-20
    Cuando el técnico de IT pide POST /api/equipos/{id}/devolucion
    Entonces recibe 200 con el equipo en "estado": "disponible", sin persona ni devolución

  @HU-MOS-02-2 @negativo
  Escenario: HU-MOS-02 criterio 2 (negativo)
    Dado el «Portátil 07» reservado a luis.garcia@empresa.com
    Cuando el técnico de IT pide POST /api/equipos/{id}/devolucion
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-MOS-02-3 @negativo
  Escenario: HU-MOS-02 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT pide POST /api/equipos/no-existe/devolucion
    Entonces recibe 404 con {"error": "No existe el equipo"}
