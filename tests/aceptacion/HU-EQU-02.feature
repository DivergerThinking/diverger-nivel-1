# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-EQU-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos de la oficina con su estado, para saber qué está libre sin escribir a IT.

  @HU-EQU-02-1 @positivo
  Escenario: HU-EQU-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» prestado a ana.perez@empresa.com hasta el 2099-11-20 y el «Monitor 02» disponible
    Cuando un empleado pide GET /api/equipos
    Entonces recibe 200 con «Portátil 07» en estado «prestado», persona ana.perez@empresa.com y devolución 2099-11-20, y «Monitor 02» en estado «disponible» sin persona ni devolución

  @HU-EQU-02-2 @negativo
  Escenario: HU-EQU-02 criterio 2 (negativo)
    Dado ningún equipo dado de alta
    Cuando un empleado pide GET /api/equipos
    Entonces recibe 200 con la lista vacía
