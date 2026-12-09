# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar los préstamos que ha tenido un equipo, para saber quién tuvo un equipo cuando se echa en falta.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado y devuelto por ana.perez@empresa.com con devolución 2099-11-20 y luego reservado por luis.garcia@empresa.com con devolución 2099-12-01
    Cuando el técnico de IT pide GET /api/equipos/{id}/historial
    Entonces recibe 200 con primero el préstamo de luis.garcia@empresa.com en estado "reservado" y después el de ana.perez@empresa.com en estado "devuelto"

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT pide GET /api/equipos/no-existe/historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
