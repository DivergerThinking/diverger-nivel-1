# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos de la oficina con su estado, para saber qué está libre sin preguntar a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y el «Proyector 02» prestado a ana.perez@empresa.com con devolución 2099-11-20
    Cuando el empleado luis.garcia@empresa.com pide GET /api/equipos
    Entonces recibe 200 con el «Portátil 07» en estado "disponible" sin persona ni devolución y el «Proyector 02» en estado "prestado" con "persona": "ana.perez@empresa.com" y "devolucion": "2099-11-20"

  @HU-INV-02-2 @negativo
  Escenario: HU-INV-02 criterio 2 (negativo)
    Dado ningún equipo dado de alta
    Cuando el empleado luis.garcia@empresa.com pide GET /api/equipos
    Entonces recibe 200 con una lista vacía
