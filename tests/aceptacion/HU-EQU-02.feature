# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-EQU-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos de la oficina con su estado, para saber qué está libre sin preguntar a IT.

  @HU-EQU-02-1 @positivo
  Escenario: HU-EQU-02 criterio 1 (positivo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando consulta la lista de equipos
    Entonces recibe un 200 y ve «Portátil 07» con su `id` y el estado `disponible`, sin `persona` ni `devolucion`

  @HU-EQU-02-2 @negativo
  Escenario: HU-EQU-02 criterio 2 (negativo)
    Dado una persona sin sesión iniciada y el equipo «Portátil 07» dado de alta
    Cuando consulta la lista de equipos
    Entonces recibe un 401 con `{"error": "Inicia sesión con Google."}` y no ve «Portátil 07»
