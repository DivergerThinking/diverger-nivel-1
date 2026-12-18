# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos de la oficina con su estado, para saber qué está libre sin preguntar a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y el «Proyector 02» prestado a luis.gil@empresa.com hasta el 2099-11-20
    Cuando la empleada ana.lopez@empresa.com consulta los equipos
    Entonces ve «Portátil 07» como disponible y «Proyector 02» como prestado a luis.gil@empresa.com con devolución 2099-11-20

  @HU-INV-02-2 @positivo
  Escenario: HU-INV-02 criterio 2 (positivo)
    Dado el «Portátil 07» disponible
    Cuando la empleada consulta los equipos
    Entonces «Portátil 07» aparece sin persona ni fecha de devolución

  @HU-INV-02-3 @negativo
  Escenario: HU-INV-02 criterio 3 (negativo)
    Dado una petición sin token
    Cuando consulta GET /api/equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."}
