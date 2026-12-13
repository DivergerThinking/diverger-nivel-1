# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar todos los préstamos que ha tenido un equipo, para saber quién lo tuvo y cuándo si falta o vuelve dañado.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el equipo «Proyector 01» prestado y devuelto por ana.perez@empresa.com con devolución 2026-12-01 y ahora reservado por luis.gomez@empresa.com hasta el 2099-11-20
    Cuando un técnico de IT consulta GET /api/equipos/{id}/historial
    Entonces recibe 200 con primero el préstamo de luis.gomez@empresa.com en estado «reservado» y después el de ana.perez@empresa.com en estado «devuelto»

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT consulta GET /api/equipos/no-existe/historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
