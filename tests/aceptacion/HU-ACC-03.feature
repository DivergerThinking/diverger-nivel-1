# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-03
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos con su estado, para saber qué está libre sin preguntar a IT.

  @HU-ACC-03-1 @positivo
  Escenario: HU-ACC-03 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y el «Proyector 02» prestado a empleado2@empresa.com con devolución 2026-12-20
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con el «Portátil 07» en estado disponible sin persona ni devolución, y el «Proyector 02» en estado prestado con persona empleado2@empresa.com y devolución 2026-12-20

  @HU-ACC-03-2 @negativo
  Escenario: HU-ACC-03 criterio 2 (negativo)
    Dado una petición sin token de identidad
    Cuando consulta GET /api/equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."} y no ve ningún equipo
