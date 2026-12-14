# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-EQU-03
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar los préstamos que ha tenido un equipo, para saber qué personas han tenido un equipo y cuándo debían devolverlo.

  @HU-EQU-03-1 @positivo
  Escenario: HU-EQU-03 criterio 1 (positivo)
    Dado el «Portátil 07» devuelto por luis.gomez@empresa.com y ahora reservado por ana.perez@empresa.com
    Cuando un técnico de IT pide su historial
    Entonces recibe 200 con primero la reserva de ana.perez@empresa.com en estado «reservado» y después el préstamo de luis.gomez@empresa.com en estado «devuelto»

  @HU-EQU-03-2 @negativo
  Escenario: HU-EQU-03 criterio 2 (negativo)
    Dado un técnico de IT
    Cuando pide el historial de un equipo que no existe
    Entonces recibe 404 con {"error": "No existe el equipo"}
