# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los préstamos cuya fecha de devolución ya ha pasado, para reclamar los equipos cada semana sin esperar a que alguien los eche en falta.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado hoy 2026-12-09 en Madrid, el «Portátil 07» prestado hasta el 2026-12-01, el «Monitor 03» prestado hasta el 2026-11-20 y el «Proyector 02» prestado hasta el 2099-11-20
    Cuando un técnico de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con el «Monitor 03» y después el «Portátil 07», cada uno con id, nombre, persona y devolución, y sin el «Proyector 02»

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado hoy 2026-12-09 en Madrid y el «Portátil 07» prestado hasta el 2026-12-09
    Cuando un técnico de IT consulta los vencidos
    Entonces el «Portátil 07» no aparece en la lista

  @HU-SEG-01-3 @negativo
  Escenario: HU-SEG-01 criterio 3 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
