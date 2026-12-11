# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-01
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos de la oficina con su estado, para saber qué está libre sin preguntar a IT.

  @HU-SOL-01-1 @positivo
  Escenario: HU-SOL-01 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y el «Proyector 02» prestado a luis.gomez@empresa.com hasta el 2099-11-20
    Cuando un empleado abre la lista de equipos
    Entonces ve «Portátil 07» como disponible y «Proyector 02» como prestado a luis.gomez@empresa.com con devolución 2099-11-20

  @HU-SOL-01-2 @negativo
  Escenario: HU-SOL-01 criterio 2 (negativo)
    Dado una petición sin token
    Cuando abre la lista de equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."} y no ve ningún equipo
