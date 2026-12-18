# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-CON-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los préstamos cuya fecha de devolución ya ha pasado, para reclamar los equipos cada semana sin esperar a que alguien los eche en falta.

  @HU-CON-01-1 @positivo
  Escenario: HU-CON-01 criterio 1 (positivo)
    Dado hoy es 2026-12-18, el «Monitor 03» prestado hasta 2026-12-10 y el «Portátil 07» prestado hasta 2026-12-01
    Cuando el técnico de IT consulta los vencidos
    Entonces ve primero «Portátil 07» (2026-12-01) y después «Monitor 03» (2026-12-10), cada uno con su persona

  @HU-CON-01-2 @negativo
  Escenario: HU-CON-01 criterio 2 (negativo)
    Dado hoy es 2026-12-18 y el «Proyector 02» prestado hasta 2026-12-18
    Cuando el técnico de IT consulta los vencidos
    Entonces «Proyector 02» no aparece en la lista
