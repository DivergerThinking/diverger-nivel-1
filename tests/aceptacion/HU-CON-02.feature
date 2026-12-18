# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-CON-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar los préstamos que ha tenido un equipo, para saber quién tuvo el equipo y cuándo sin preguntar a nadie.

  @HU-CON-02-1 @positivo
  Escenario: HU-CON-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado y devuelto por luis.gil@empresa.com y ahora reservado a ana.lopez@empresa.com
    Cuando el técnico de IT consulta su historial
    Entonces ve primero la reserva de ana.lopez@empresa.com y después el préstamo devuelto de luis.gil@empresa.com

  @HU-CON-02-2 @negativo
  Escenario: HU-CON-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT consulta su historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
