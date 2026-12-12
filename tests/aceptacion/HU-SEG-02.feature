# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como responsable de IT, quiero consultar los préstamos que ha tenido un equipo, para saber quién tuvo un equipo y cuándo sin preguntar a nadie.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado y devuelto por empleado2@empresa.com con devolución 2026-12-05, y después reservado por empleado1@empresa.com con devolución 2026-12-20
    Cuando un responsable de IT consulta GET /api/equipos/{id}/historial
    Entonces recibe 200 con primero el préstamo de empleado1@empresa.com en estado reservado y después el de empleado2@empresa.com en estado devuelto

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id "no-existe"
    Cuando un responsable de IT consulta GET /api/equipos/no-existe/historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
