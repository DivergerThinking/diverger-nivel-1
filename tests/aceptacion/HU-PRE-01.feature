# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo libre
  Como empleado, quiero pedir un equipo libre con la fecha en que lo devolveré, para tenerlo asegurado a mi nombre hasta recogerlo, sin escribir a IT ni competir con otra persona.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando pide «Portátil 07» con la devolución «2099-11-20»
    Entonces recibe un 201 con el equipo en estado `reservado`, la persona «luis.gomez@empresa.com» y la devolución «2099-11-20»

  @HU-PRE-01-2 @positivo
  Escenario: HU-PRE-01 criterio 2 (positivo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Monitor 12» en estado `disponible`
    Cuando pide «Monitor 12» con la fecha de hoy en Madrid como devolución
    Entonces recibe un 201 con el equipo en estado `reservado`

  @HU-PRE-01-3 @positivo
  Escenario: HU-PRE-01 criterio 3 (positivo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Monitor 12» reservado por «ana.perez@empresa.com» hasta el «2099-11-20»
    Cuando consulta la lista de equipos
    Entonces ve «Monitor 12» con el estado `reservado`, la persona «ana.perez@empresa.com» y la devolución «2099-11-20»

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado el equipo «Portátil 07» en estado `disponible`
    Cuando «luis.gomez@empresa.com» y «ana.perez@empresa.com» lo piden en el mismo momento con la devolución «2099-11-20»
    Entonces una de las dos personas recibe un 201 y la otra un 409 con `{"error": "El equipo no está disponible"}`, y la lista muestra el equipo `reservado` a nombre de la persona que recibe el 201

  @HU-PRE-01-5 @negativo
  Escenario: HU-PRE-01 criterio 5 (negativo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Proyector 03» reservado por «ana.perez@empresa.com»
    Cuando pide «Proyector 03» con la devolución «2099-11-20»
    Entonces recibe un 409 con `{"error": "El equipo no está disponible"}` y la reserva sigue a nombre de «ana.perez@empresa.com»

  @HU-PRE-01-6 @negativo
  Escenario: HU-PRE-01 criterio 6 (negativo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando pide «Portátil 07» sin fecha de devolución
    Entonces recibe un 400 con `{"error": "Falta la fecha de devolución"}` y el equipo sigue `disponible`

  @HU-PRE-01-7 @negativo
  Escenario: HU-PRE-01 criterio 7 (negativo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando pide «Portátil 07» con la devolución «2026-02-30»
    Entonces recibe un 400 con `{"error": "La fecha de devolución no es válida"}` y el equipo sigue `disponible`

  @HU-PRE-01-8 @negativo
  Escenario: HU-PRE-01 criterio 8 (negativo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando pide «Portátil 07» con la devolución «2020-01-10», anterior a hoy
    Entonces recibe un 400 con `{"error": "La fecha de devolución ya ha pasado"}` y el equipo sigue `disponible`

  @HU-PRE-01-9 @negativo
  Escenario: HU-PRE-01 criterio 9 (negativo)
    Dado el empleado «luis.gomez@empresa.com» y ningún equipo con el id «no-existe»
    Cuando pide el equipo «no-existe» con la devolución «2099-11-20»
    Entonces recibe un 404 con `{"error": "No existe el equipo"}`
