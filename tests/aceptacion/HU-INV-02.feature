# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos con su estado, para saber qué está libre sin preguntar a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible y el «Proyector 01» prestado a luis.gomez@empresa.com hasta 2099-11-20
    Cuando la empleada ana.perez@empresa.com consulta los equipos
    Entonces ve «Portátil 07» disponible y «Proyector 01» prestado a luis.gomez@empresa.com con devolución 2099-11-20

  @HU-INV-02-2 @negativo
  Escenario: HU-INV-02 criterio 2 (negativo)
    Dado una persona sin sesión iniciada
    Cuando consulta los equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."} y no ve ningún equipo
