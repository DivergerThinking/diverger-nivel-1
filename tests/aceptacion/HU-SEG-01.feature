# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como responsable de IT, quiero ver los préstamos vencidos, del más antiguo al más reciente, para reclamar cada semana los equipos que faltan sin preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado la responsable de IT «marta.ruiz@empresa.com», «Portátil 07» prestado a «ana.perez@empresa.com» hasta el «2020-03-15» y «Monitor 12» prestado a «luis.gomez@empresa.com» hasta el «2020-01-10»
    Cuando consulta los préstamos vencidos
    Entonces recibe un 200 y ve «Monitor 12» antes que «Portátil 07», cada uno con `id`, `nombre`, `persona` y `devolucion`

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Proyector 03» prestado a «ana.perez@empresa.com» con la fecha de hoy en Madrid como devolución
    Cuando consulta los préstamos vencidos
    Entonces recibe un 200 y «Proyector 03» no aparece en la lista

  @HU-SEG-01-3 @negativo
  Escenario: HU-SEG-01 criterio 3 (negativo)
    Dado el empleado «luis.gomez@empresa.com», que no es de IT
    Cuando consulta los préstamos vencidos
    Entonces recibe un 403 con `{"error": "Solo IT puede hacer esto."}` y no ve ningún préstamo
