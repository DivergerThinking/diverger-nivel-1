# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos de la oficina con su estado, para saber qué está libre sin preguntar a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» prestado a ana.perez@empresa.com hasta el 2099-11-20 y el «Proyector 02» disponible
    Cuando el empleado luis.gomez@empresa.com consulta los equipos
    Entonces ve «Portátil 07» prestado con persona ana.perez@empresa.com y devolución 2099-11-20, y «Proyector 02» disponible sin persona ni devolución

  @HU-INV-02-2 @positivo
  Escenario: HU-INV-02 criterio 2 (positivo)
    Dado ningún equipo dado de alta
    Cuando el empleado luis.gomez@empresa.com consulta los equipos
    Entonces recibe 200 con una lista vacía

  @HU-INV-02-3 @negativo
  Escenario: HU-INV-02 criterio 3 (negativo)
    Dado el equipo «Proyector 02» devuelto por ana.perez@empresa.com
    Cuando el empleado luis.gomez@empresa.com consulta los equipos
    Entonces ve «Proyector 02» disponible, sin persona ni devolución
