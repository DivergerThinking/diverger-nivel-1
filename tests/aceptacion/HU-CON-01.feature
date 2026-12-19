# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-CON-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los préstamos cuya fecha de devolución ya ha pasado, para reclamar los equipos cada semana sin preguntar a nadie.

  @HU-CON-01-1 @positivo
  Escenario: HU-CON-01 criterio 1 (positivo)
    Dado hoy es 2026-12-19 en Madrid, «Monitor 03» prestado hasta 2026-12-01, «Portátil 07» prestado hasta 2026-12-10 y «Proyector 01» prestado hasta 2099-11-20
    Cuando un técnico de IT consulta los vencidos
    Entonces ve «Monitor 03» y después «Portátil 07», cada uno con su persona y fecha, y no ve «Proyector 01»

  @HU-CON-01-2 @negativo
  Escenario: HU-CON-01 criterio 2 (negativo)
    Dado hoy es 2026-12-19 en Madrid y «Portátil 07» reservado con devolución 2026-12-01
    Cuando un técnico de IT consulta los vencidos
    Entonces la lista no incluye «Portátil 07»

  @HU-CON-01-3 @negativo
  Escenario: HU-CON-01 criterio 3 (negativo)
    Dado hoy es 2026-12-19 en Madrid y «Monitor 03» prestado con devolución 2026-12-19
    Cuando un técnico de IT consulta los vencidos
    Entonces la lista no incluye «Monitor 03»

  @HU-CON-01-4 @negativo
  Escenario: HU-CON-01 criterio 4 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando consulta los vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
