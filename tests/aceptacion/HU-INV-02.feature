# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver todos los equipos con su estado, para saber qué está libre sin preguntar a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el «Proyector 02» prestado a luis.gomez@empresa.com hasta el 2099-11-20 y el «Monitor 03» reservado a luis.gomez@empresa.com hasta el 2099-11-20
    Cuando la empleada ana.perez@empresa.com consulta GET /api/equipos
    Entonces recibe 200 con el «Proyector 02» en estado prestado y el «Monitor 03» en estado reservado, ambos con persona luis.gomez@empresa.com y devolucion 2099-11-20

  @HU-INV-02-2 @positivo
  Escenario: HU-INV-02 criterio 2 (positivo)
    Dado el «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com consulta GET /api/equipos
    Entonces el «Portátil 07» aparece en estado disponible sin persona ni devolucion

  @HU-INV-02-3 @negativo
  Escenario: HU-INV-02 criterio 3 (negativo)
    Dado ningún equipo dado de alta
    Cuando la empleada ana.perez@empresa.com consulta GET /api/equipos
    Entonces recibe 200 con una lista vacía
