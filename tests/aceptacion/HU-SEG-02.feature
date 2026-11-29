# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar el historial de préstamos de un equipo, para saber quién lo ha tenido cuando aparece un daño o falta un accesorio.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» con un préstamo devuelto de «ana.perez@empresa.com» con devolución «2026-10-15» y, después, un préstamo en curso de «lucia.gomez@empresa.com» con devolución «2099-11-20»
    Cuando la cuenta de IT «it@empresa.com» consulta el historial de «Portátil 07»
    Entonces ve primero el préstamo de «lucia.gomez@empresa.com» con «2099-11-20» y estado `prestado`, y después el de «ana.perez@empresa.com» con «2026-10-15» y estado `devuelto`

  @HU-SEG-02-2 @positivo
  Escenario: HU-SEG-02 criterio 2 (positivo)
    Dado el equipo «Proyector 02» con estado `reservado` a nombre de «marcos.ruiz@empresa.com» con devolución «2099-11-20», sin préstamos anteriores
    Cuando la cuenta de IT «it@empresa.com» consulta el historial de «Proyector 02»
    Entonces ve un solo préstamo, de «marcos.ruiz@empresa.com», con «2099-11-20» y estado `reservado`

  @HU-SEG-02-3 @negativo
  Escenario: HU-SEG-02 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando envía `GET /api/equipos/no-existe/historial`
    Entonces recibe 404 con «No existe el equipo»
