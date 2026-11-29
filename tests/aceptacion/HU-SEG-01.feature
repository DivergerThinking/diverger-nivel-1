# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-01
Característica: Ver los préstamos vencidos
  Como técnico de IT, quiero ver los préstamos vencidos, del más antiguo al más reciente, para reclamar los equipos cada semana sin tener que preguntar a nadie.

  @HU-SEG-01-1 @positivo
  Escenario: HU-SEG-01 criterio 1 (positivo)
    Dado el 29 de noviembre de 2026 en Madrid, «Portátil 07» prestado a «lucia.gomez@empresa.com» con devolución «2026-11-20», «Monitor 03» prestado a «ana.perez@empresa.com» con devolución «2026-11-10» y «Proyector 02» prestado a «marcos.ruiz@empresa.com» con devolución «2026-11-29»
    Cuando la cuenta de IT «it@empresa.com» abre los préstamos vencidos
    Entonces ve «Monitor 03» y después «Portátil 07», cada uno con `id`, `nombre`, `persona` y `devolucion`, y no ve «Proyector 02»

  @HU-SEG-01-2 @negativo
  Escenario: HU-SEG-01 criterio 2 (negativo)
    Dado el 29 de noviembre de 2026 en Madrid, el equipo «Altavoz 01» con estado `reservado` a nombre de «marcos.ruiz@empresa.com» con devolución «2026-11-15», sin entregar
    Cuando la cuenta de IT «it@empresa.com» abre los préstamos vencidos
    Entonces «Altavoz 01» no aparece en la lista, porque no está prestado

  @HU-SEG-01-3 @negativo
  Escenario: HU-SEG-01 criterio 3 (negativo)
    Dado una sesión de la empleada «lucia.gomez@empresa.com»
    Cuando envía `GET /api/prestamos/vencidos`
    Entonces recibe 403 con «Solo IT puede hacer esto.» y no recibe ningún préstamo
