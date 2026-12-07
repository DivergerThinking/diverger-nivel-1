# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar los préstamos de un equipo, para saber quién tuvo el equipo y hasta cuándo sin revisar la hoja de cálculo.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el «Portátil 07» devuelto por luis.gomez@empresa.com y ahora prestado a ana.perez@empresa.com
    Cuando un técnico de IT consulta GET /api/equipos/{id}/historial
    Entonces recibe 200 con el préstamo de ana.perez@empresa.com en estado «prestado» primero y el de luis.gomez@empresa.com en estado «devuelto» después

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT consulta GET /api/equipos/no-existe/historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
