# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-CTL-02
Característica: Consultar el historial de un equipo
  Como responsable de IT, quiero consultar todos los préstamos de un equipo, para comprobar quién lo ha tenido y hasta cuándo sin buscar en la hoja de cálculo ni en correos antiguos.

  @HU-CTL-02-1 @positivo
  Escenario: HU-CTL-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado a luis.gomez@empresa.com hasta el 2026-11-10 y devuelto, y después reservado por ana.perez@empresa.com hasta el 2026-12-20
    Cuando una cuenta de IT consulta GET /api/equipos/{id}/historial
    Entonces recibe 200 con primero ana.perez@empresa.com, 2026-12-20, reservado, y después luis.gomez@empresa.com, 2026-11-10, devuelto

  @HU-CTL-02-2 @negativo
  Escenario: HU-CTL-02 criterio 2 (negativo)
    Dado una cuenta de IT y ningún equipo con el id «no-existe»
    Cuando consulta GET /api/equipos/no-existe/historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
