# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los equipos prestados cuya fecha de devolución es anterior a hoy, para reclamarlos cada semana sin preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado hoy es 2026-12-07 en Madrid, el «Portátil 07» prestado hasta 2026-12-01 y el «Monitor 02» prestado hasta 2026-11-15
    Cuando un técnico de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con el «Monitor 02» primero y el «Portátil 07» después, cada uno con id, nombre, persona y devolución

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado hoy es 2026-12-07 en Madrid y el «Portátil 07» prestado hasta 2026-12-07
    Cuando un técnico de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con una lista vacía
