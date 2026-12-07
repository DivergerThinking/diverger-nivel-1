# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos con su estado y, si están ocupados, quién los tiene y hasta cuándo, para saber qué está libre sin preguntar a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y el «Monitor 02» prestado a ana.perez@empresa.com hasta 2099-11-20
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con el «Portátil 07» en estado «disponible» sin persona ni devolución, y el «Monitor 02» en estado «prestado» con persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-INV-02-2 @positivo
  Escenario: HU-INV-02 criterio 2 (positivo)
    Dado el «Proyector 01» reservado por luis.gomez@empresa.com hasta 2099-12-01
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con el «Proyector 01» en estado «reservado», persona luis.gomez@empresa.com y devolución 2099-12-01

  @HU-INV-02-3 @negativo
  Escenario: HU-INV-02 criterio 3 (negativo)
    Dado una petición sin token
    Cuando consulta GET /api/equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."} y no ve ningún equipo
