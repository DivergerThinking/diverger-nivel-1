# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-05
Característica: Apuntar la devolución de un equipo
  Como responsable de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a estar disponible para el siguiente empleado sin actualizar ninguna hoja de cálculo.

  @HU-PRE-05-1 @positivo
  Escenario: HU-PRE-05 criterio 1 (positivo)
    Dado una cuenta de IT y el «Monitor 03» prestado a ana.perez@empresa.com hasta el 2026-12-20
    Cuando envía POST /api/equipos/{id}/devolucion
    Entonces recibe 200 con el equipo en estado disponible, sin persona ni devolucion

  @HU-PRE-05-2 @negativo
  Escenario: HU-PRE-05 criterio 2 (negativo)
    Dado una cuenta de IT y el «Portátil 07» reservado por ana.perez@empresa.com
    Cuando envía POST /api/equipos/{id}/devolucion
    Entonces recibe 409 con {"error": "El equipo no está prestado"}

  @HU-PRE-05-3 @negativo
  Escenario: HU-PRE-05 criterio 3 (negativo)
    Dado una cuenta de IT y ningún equipo con el id «no-existe»
    Cuando envía POST /api/equipos/no-existe/devolucion
    Entonces recibe 404 con {"error": "No existe el equipo"}
