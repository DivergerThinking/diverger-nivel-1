# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver la lista de préstamos cuya fecha de devolución ya ha pasado, para revisar los vencidos cada semana sin tener que preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado hoy es 2026-12-06 en Madrid, «Monitor 03» prestado hasta el 2026-11-30 y «Proyector 02» prestado hasta el 2026-11-15
    Cuando IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con «Proyector 02» primero y «Monitor 03» después, cada uno con id, nombre, persona y devolución

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado hoy es 2026-12-06 en Madrid y solo «Portátil 07» prestado, hasta el 2026-12-06
    Cuando IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con una lista vacía

  @HU-SEG-01-3 @negativo
  Escenario: HU-SEG-01 criterio 3 (negativo)
    Dado hoy es 2026-12-06 en Madrid y «Monitor 04» reservado hasta el 2026-11-01
    Cuando IT consulta GET /api/prestamos/vencidos
    Entonces «Monitor 04» no aparece en la lista

  @HU-SEG-01-4 @negativo
  Escenario: HU-SEG-01 criterio 4 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
