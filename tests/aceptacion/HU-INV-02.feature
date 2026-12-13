# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver la lista de equipos con su estado, para saber qué está libre sin escribir a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y el «Monitor 02» reservado por ana.perez@empresa.com hasta el 2099-11-20
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con «Portátil 07» en estado «disponible» sin persona ni devolución, y «Monitor 02» en estado «reservado» con persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-INV-02-2 @negativo
  Escenario: HU-INV-02 criterio 2 (negativo)
    Dado ningún equipo dado de alta
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con una lista vacía
