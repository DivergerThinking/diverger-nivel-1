# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los equipos prestados cuya fecha de devolución ya ha pasado, para reclamarlos cada semana sin tener que preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado en Madrid es 2026-12-11, el «Monitor 03» prestado hasta el 2026-12-01 y el «Portátil 07» prestado hasta el 2026-11-20
    Cuando un técnico de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con el «Portátil 07» primero y el «Monitor 03» después, cada uno con id, nombre, persona y devolucion

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado en Madrid es 2026-12-11 y el «Proyector 02» prestado hasta el 2026-12-11
    Cuando un técnico de IT consulta GET /api/prestamos/vencidos
    Entonces el «Proyector 02» no aparece en la lista
