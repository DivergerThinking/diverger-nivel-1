# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como responsable de IT, quiero ver los préstamos cuya fecha de devolución ya ha pasado, para revisar los vencidos cada semana sin tener que preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado hoy 2026-12-12 en Madrid, el «Monitor 03» prestado con devolución 2026-12-10, el «Portátil 07» prestado con devolución 2026-12-01 y el «Proyector 02» prestado con devolución 2026-12-12
    Cuando un responsable de IT consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con el «Portátil 07» y después el «Monitor 03», cada uno con id, nombre, persona y devolución, y sin el «Proyector 02»

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado una sesión de empleado1@empresa.com, que no está en CORREOS_IT
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
