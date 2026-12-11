# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como responsable de IT, quiero ver los préstamos cuya fecha de devolución es anterior a hoy, para revisarlos cada semana sin tener que preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado hoy 2026-12-11 en Madrid, el «Monitor 03» prestado hasta el 2026-12-01 y el «Portátil 07» hasta el 2026-11-20
    Cuando IT abre los préstamos vencidos
    Entonces ve primero el «Portátil 07» y después el «Monitor 03», cada uno con su persona y su devolución

  @HU-SEG-01-2 @positivo
  Escenario: HU-SEG-01 criterio 2 (positivo)
    Dado hoy 2026-12-11 en Madrid y el «Proyector 04» prestado en el mostrador con devolución 2026-12-05
    Cuando IT abre los préstamos vencidos
    Entonces el «Proyector 04» aparece en la lista

  @HU-SEG-01-3 @negativo
  Escenario: HU-SEG-01 criterio 3 (negativo)
    Dado hoy 2026-12-11 en Madrid y el «Proyector 02» prestado hasta el 2026-12-11
    Cuando IT abre los préstamos vencidos
    Entonces el «Proyector 02» no aparece

  @HU-SEG-01-4 @negativo
  Escenario: HU-SEG-01 criterio 4 (negativo)
    Dado el «Portátil 05» reservado hasta el 2026-11-01 y aún no entregado
    Cuando IT abre los préstamos vencidos
    Entonces el «Portátil 05» no aparece
