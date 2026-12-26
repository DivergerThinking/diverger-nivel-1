# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-CON-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los préstamos cuya fecha de devolución es anterior a hoy, para reclamar los equipos cada semana sin preguntar a nadie.

  @HU-CON-01-1 @positivo
  Escenario: HU-CON-01 criterio 1 (positivo)
    Dado hoy 26 de diciembre de 2026 en Madrid, el «Monitor 03» prestado hasta el 20 de diciembre de 2026 y el «Portátil 07» prestado hasta el 10 de diciembre de 2026
    Cuando un técnico de IT consulta los vencidos
    Entonces ve primero el «Portátil 07» con devolución «2026-12-10» y después el «Monitor 03» con devolución «2026-12-20», cada uno con su persona; cada elemento de la respuesta lleva `id`, `nombre`, `persona` y `devolucion`

  @HU-CON-01-2 @negativo
  Escenario: HU-CON-01 criterio 2 (negativo)
    Dado hoy 26 de diciembre de 2026 en Madrid y el «Proyector 02» prestado hasta el 26 de diciembre de 2026
    Cuando un técnico de IT consulta los vencidos
    Entonces el «Proyector 02» no aparece en la lista

  @HU-CON-01-3 @negativo
  Escenario: HU-CON-01 criterio 3 (negativo)
    Dado hoy 26 de diciembre de 2026 en Madrid y el «Portátil 08» reservado hasta el 1 de diciembre de 2026
    Cuando un técnico de IT consulta los vencidos
    Entonces el «Portátil 08» no aparece en la lista, porque no está prestado
