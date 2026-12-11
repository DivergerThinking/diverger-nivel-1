# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar los préstamos que ha tenido un equipo, para saber quién lo tuvo cuando aparece dañado o desaparece.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado a luis.gomez@empresa.com y devuelto, y después reservado a ana.perez@empresa.com hasta el 2099-11-20
    Cuando un técnico de IT consulta GET /api/equipos/{id}/historial
    Entonces recibe 200 con la reserva de ana.perez@empresa.com primero y el préstamo devuelto de luis.gomez@empresa.com después

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT consulta GET /api/equipos/no-existe/historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
