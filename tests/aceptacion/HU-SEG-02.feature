# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar todos los préstamos que ha tenido un equipo, para saber quién tuvo un equipo y hasta cuándo cuando alguien lo echa en falta.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado y devuelto por luis.gomez@empresa.com con devolución 2026-11-10 y ahora reservado por ana.perez@empresa.com hasta el 2099-11-20
    Cuando IT consulta GET /api/equipos/{id}/historial
    Entonces recibe 200 con primero el de ana.perez@empresa.com en estado «reservado» y después el de luis.gomez@empresa.com en estado «devuelto»

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando IT consulta GET /api/equipos/no-existe/historial
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-SEG-02-3 @negativo
  Escenario: HU-SEG-02 criterio 3 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando consulta GET /api/equipos/{id}/historial del «Portátil 07»
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
