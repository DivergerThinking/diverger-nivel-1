# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver todos los equipos con su estado, para saber qué está libre sin preguntar a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y el «Monitor 03» prestado a luis.gomez@empresa.com hasta el 2099-11-20
    Cuando la empleada ana.perez@empresa.com consulta GET /api/equipos
    Entonces recibe 200 con «Portátil 07» en estado «disponible» y «Monitor 03» en estado «prestado» con persona luis.gomez@empresa.com y devolución 2099-11-20

  @HU-INV-02-2 @positivo
  Escenario: HU-INV-02 criterio 2 (positivo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com consulta GET /api/equipos
    Entonces «Portátil 07» aparece sin los campos persona y devolución

  @HU-INV-02-3 @negativo
  Escenario: HU-INV-02 criterio 3 (negativo)
    Dado una petición sin token de identidad
    Cuando consulta GET /api/equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."} y ninguna lista de equipos
