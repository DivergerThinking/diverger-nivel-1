# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar el historial de préstamos de un equipo, para saber quién ha tenido cada equipo y hasta cuándo sin preguntar a nadie.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado a luis.gomez@empresa.com con devolución 2026-11-10 y ya devuelto, y ahora prestado a ana.perez@empresa.com con devolución 2026-12-20
    Cuando un técnico de IT consulta GET /api/equipos/{id}/historial
    Entonces recibe 200 con primero ana.perez@empresa.com, 2026-12-20, «prestado», y después luis.gomez@empresa.com, 2026-11-10, «devuelto»

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT consulta GET /api/equipos/no-existe/historial
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-SEG-02-3 @negativo
  Escenario: HU-SEG-02 criterio 3 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando consulta el historial del «Portátil 07»
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
