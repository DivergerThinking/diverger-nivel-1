# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los préstamos cuya fecha de devolución ya ha pasado, para revisar los vencidos cada semana sin preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado hoy es 2026-12-09 en Madrid, el «Monitor 03» prestado con devolución 2026-12-01 y el «Proyector 02» prestado con devolución 2026-11-15
    Cuando el técnico de IT pide GET /api/prestamos/vencidos
    Entonces recibe 200 con el «Proyector 02» primero y el «Monitor 03» después, cada uno con id, nombre, persona y devolución

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado hoy es 2026-12-09 en Madrid, el «Portátil 07» prestado con devolución 2026-12-09 y el «Portátil 08» reservado con devolución 2026-12-01
    Cuando el técnico de IT pide GET /api/prestamos/vencidos
    Entonces recibe 200 con una lista vacía
