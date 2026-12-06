# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-CTL-01
Característica: Ver los préstamos vencidos
  Como responsable de IT, quiero ver los equipos prestados cuya fecha de devolución ya ha pasado, para reclamarlos cada semana sin esperar a que alguien eche en falta un equipo.

  @HU-CTL-01-1 @positivo
  Escenario: HU-CTL-01 criterio 1 (positivo)
    Dado el 2026-12-06 en Madrid, el «Monitor 03» prestado hasta el 2026-12-01 y el «Proyector 02» prestado hasta el 2026-11-28
    Cuando una cuenta de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con el «Proyector 02» primero y el «Monitor 03» después, cada uno con id, nombre, persona y devolucion

  @HU-CTL-01-2 @negativo
  Escenario: HU-CTL-01 criterio 2 (negativo)
    Dado el 2026-12-06 en Madrid y el «Portátil 07» prestado hasta el 2026-12-06
    Cuando una cuenta de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 sin el «Portátil 07» en la lista

  @HU-CTL-01-3 @negativo
  Escenario: HU-CTL-01 criterio 3 (negativo)
    Dado el 2026-12-06 en Madrid y el «Monitor 04» reservado hasta el 2026-12-01
    Cuando una cuenta de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 sin el «Monitor 04» en la lista
