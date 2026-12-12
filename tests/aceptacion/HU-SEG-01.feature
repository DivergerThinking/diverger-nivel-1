# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los préstamos cuya fecha de devolución ya ha pasado, para reclamar los equipos cada semana sin preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado hoy es el 2026-12-12 en Madrid, «Portátil 07» prestado hasta el 2026-12-05 y «Proyector 02» prestado hasta el 2026-11-30
    Cuando el técnico de IT consulta los vencidos
    Entonces ve primero «Proyector 02» y después «Portátil 07»

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado hoy es el 2026-12-12 en Madrid y «Monitor 03» prestado hasta el 2026-12-12
    Cuando el técnico de IT consulta los vencidos
    Entonces «Monitor 03» no aparece en la lista
