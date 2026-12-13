# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los equipos prestados cuya fecha de devolución ya ha pasado, para revisar los vencidos cada semana sin tener que preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado hoy es 2026-12-13 en Madrid, «Proyector 01» prestado a ana.perez@empresa.com hasta el 2026-12-01 y «Portátil 07» prestado a luis.gomez@empresa.com hasta el 2026-12-10
    Cuando un técnico de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con «Proyector 01» primero y «Portátil 07» después, cada uno con id, nombre, persona y devolución

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado hoy es 2026-12-13 en Madrid, «Monitor 02» prestado hasta el 2026-12-13 y «Portátil 08» reservado hasta el 2026-12-01
    Cuando un técnico de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con una lista vacía
