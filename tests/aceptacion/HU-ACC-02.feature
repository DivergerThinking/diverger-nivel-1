# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver todos los equipos con su estado, para saber qué está libre sin preguntar a IT.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y el «Proyector 02» prestado a luis.gomez@empresa.com hasta el 2099-11-20
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con el «Portátil 07» en estado disponible sin persona ni devolución, y el «Proyector 02» en estado prestado con persona luis.gomez@empresa.com y devolución 2099-11-20

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado ningún equipo dado de alta
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con una lista vacía
