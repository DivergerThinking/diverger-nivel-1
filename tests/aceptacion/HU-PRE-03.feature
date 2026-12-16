# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como responsable de IT, quiero prestar un equipo disponible a quien viene a pedirlo al mostrador, para que también los préstamos sin solicitud queden registrados en la aplicación.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando presta «Portátil 07» a «ana.perez@empresa.com» con la devolución «2099-11-20»
    Entonces recibe un 201 con el equipo en estado `prestado`, la persona «ana.perez@empresa.com» y la devolución «2099-11-20»

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Monitor 12» en estado `disponible`
    Cuando presta «Monitor 12» a «ana.perez@empresa.com» con la devolución «2020-01-10», anterior a hoy
    Entonces recibe un 201 con el equipo en estado `prestado` y la devolución «2020-01-10»

  @HU-PRE-03-3 @positivo
  Escenario: HU-PRE-03 criterio 3 (positivo)
    Dado el empleado «luis.gomez@empresa.com» y el equipo «Proyector 03» prestado a «ana.perez@empresa.com» hasta el «2099-12-01»
    Cuando consulta la lista de equipos
    Entonces ve «Proyector 03» con el estado `prestado`, la persona «ana.perez@empresa.com» y la devolución «2099-12-01»

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el equipo «Proyector 03» en estado `disponible`
    Cuando «luis.gomez@empresa.com» lo pide en el mismo momento en que «marta.ruiz@empresa.com» lo presta a «ana.perez@empresa.com», los dos con la devolución «2099-11-20»
    Entonces una de las dos peticiones recibe un 201 y la otra un 409 con `{"error": "El equipo no está disponible"}`, y el equipo queda a nombre de una sola persona

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» reservado por «luis.gomez@empresa.com»
    Cuando presta «Portátil 07» a «ana.perez@empresa.com» con la devolución «2099-11-20»
    Entonces recibe un 409 con `{"error": "El equipo no está disponible"}` y la reserva sigue a nombre de «luis.gomez@empresa.com»

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando presta «Portátil 07» con la devolución «2099-11-20» y sin persona
    Entonces recibe un 400 con `{"error": "Faltan la persona o la fecha de devolución"}` y el equipo sigue `disponible`

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando presta «Portátil 07» a «ana.perez@empresa.com» sin fecha de devolución
    Entonces recibe un 400 con `{"error": "Faltan la persona o la fecha de devolución"}` y el equipo sigue `disponible`

  @HU-PRE-03-8 @negativo
  Escenario: HU-PRE-03 criterio 8 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» en estado `disponible`
    Cuando presta «Portátil 07» a «ana.perez@empresa.com» con la devolución «2026-02-30»
    Entonces recibe un 400 con `{"error": "La fecha de devolución no es válida"}` y el equipo sigue `disponible`

  @HU-PRE-03-9 @negativo
  Escenario: HU-PRE-03 criterio 9 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y ningún equipo con el id «no-existe»
    Cuando presta el equipo «no-existe» a «ana.perez@empresa.com» con la devolución «2099-11-20»
    Entonces recibe un 404 con `{"error": "No existe el equipo"}`

  @HU-PRE-03-10 @negativo
  Escenario: HU-PRE-03 criterio 10 (negativo)
    Dado el empleado «luis.gomez@empresa.com», que no es de IT, y el equipo «Portátil 07» en estado `disponible`
    Cuando presta «Portátil 07» a «ana.perez@empresa.com» con la devolución «2099-11-20»
    Entonces recibe un 403 con `{"error": "Solo IT puede hacer esto."}` y el equipo sigue `disponible`
