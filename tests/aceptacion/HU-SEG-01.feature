# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los préstamos cuya fecha de devolución ya ha pasado, para reclamar los equipos cada semana sin preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado un técnico de IT, hoy 2026-12-09 en Madrid, «Monitor 02» prestado hasta el 2026-12-01 y «Portátil 07» prestado hasta el 2026-11-20
    Cuando abre los préstamos vencidos
    Entonces ve primero «Portátil 07» (2026-11-20) y después «Monitor 02» (2026-12-01)

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado un técnico de IT, hoy 2026-12-09 en Madrid y «Proyector 01» prestado hasta el 2026-12-09
    Cuando abre los préstamos vencidos
    Entonces «Proyector 01» no aparece en la lista

  @HU-SEG-01-3 @negativo
  Escenario: HU-SEG-01 criterio 3 (negativo)
    Dado una empleada que no está en CORREOS_IT
    Cuando pide GET /api/prestamos/vencidos
    Entonces recibe 403 con «Solo IT puede hacer esto.»
