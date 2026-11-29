# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-03
Característica: Validar la fecha de devolución de una solicitud
  Como empleado, quiero recibir un aviso cuando la fecha de devolución de mi solicitud falta, no existe o ya ha pasado, para corregirla en el momento y no dejar una reserva con una fecha imposible.

  @HU-SOL-03-1 @positivo
  Escenario: HU-SOL-03 criterio 1 (positivo)
    Dado el 29 de noviembre de 2026 en Madrid, el equipo «Portátil 07» con estado `disponible`
    Cuando la empleada «lucia.gomez@empresa.com» pide «Portátil 07» con la fecha de devolución «2026-11-29»
    Entonces recibe 201 y el equipo queda reservado con `devolucion: "2026-11-29"`

  @HU-SOL-03-2 @negativo
  Escenario: HU-SOL-03 criterio 2 (negativo)
    Dado el equipo «Portátil 07» con estado `disponible`
    Cuando la empleada «lucia.gomez@empresa.com» pide «Portátil 07» sin fecha de devolución
    Entonces recibe 400 con «Falta la fecha de devolución» y «Portátil 07» sigue disponible

  @HU-SOL-03-3 @negativo
  Escenario: HU-SOL-03 criterio 3 (negativo)
    Dado el equipo «Portátil 07» con estado `disponible`
    Cuando la empleada «lucia.gomez@empresa.com» pide «Portátil 07» con la fecha de devolución «2026-02-30»
    Entonces recibe 400 con «La fecha de devolución no es válida» y «Portátil 07» sigue disponible

  @HU-SOL-03-4 @negativo
  Escenario: HU-SOL-03 criterio 4 (negativo)
    Dado el equipo «Portátil 07» con estado `disponible`
    Cuando la empleada «lucia.gomez@empresa.com» pide «Portátil 07» con la fecha de devolución «20/11/2026»
    Entonces recibe 400 con «La fecha de devolución no es válida» y «Portátil 07» sigue disponible

  @HU-SOL-03-5 @negativo
  Escenario: HU-SOL-03 criterio 5 (negativo)
    Dado el 29 de noviembre de 2026 en Madrid, el equipo «Portátil 07» con estado `disponible`
    Cuando la empleada «lucia.gomez@empresa.com» pide «Portátil 07» con la fecha de devolución «2026-11-28»
    Entonces recibe 400 con «La fecha de devolución ya ha pasado» y «Portátil 07» sigue disponible
