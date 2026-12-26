# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-CON-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar los préstamos que ha tenido un equipo, para saber quién lo ha tenido y hasta cuándo sin preguntar a nadie.

  @HU-CON-02-1 @positivo
  Escenario: HU-CON-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado y devuelto por «ana.perez@empresa.com» con devolución «2026-11-10» y ahora reservado a «luis.gomez@empresa.com» con devolución «2099-11-20»
    Cuando un técnico de IT consulta su historial
    Entonces ve primero «luis.gomez@empresa.com», «2099-11-20», «reservado» y después «ana.perez@empresa.com», «2026-11-10», «devuelto»

  @HU-CON-02-2 @positivo
  Escenario: HU-CON-02 criterio 2 (positivo)
    Dado el «Monitor 03» prestado a «ana.perez@empresa.com» con devolución «2099-11-20»
    Cuando un técnico de IT consulta su historial
    Entonces ve primero «ana.perez@empresa.com», «2099-11-20», «prestado»

  @HU-CON-02-3 @negativo
  Escenario: HU-CON-02 criterio 3 (negativo)
    Dado no existe ningún equipo con el id «no-existe»
    Cuando un técnico de IT consulta su historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
