# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-GES-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar la devolución de un equipo prestado, para que vuelva a estar disponible para el siguiente empleado.

  @HU-GES-04-1 @positivo
  Escenario: HU-GES-04 criterio 1 (positivo)
    Dado el equipo «Monitor 03» con estado `prestado` a «ana.perez@empresa.com» con devolución «2099-11-20» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando apunta la devolución de «Monitor 03»
    Entonces recibe 200 y el equipo queda con `estado: "disponible"`, sin `persona` ni `devolucion`

  @HU-GES-04-2 @negativo
  Escenario: HU-GES-04 criterio 2 (negativo)
    Dado el equipo «Portátil 07» con estado `reservado` a nombre de «lucia.gomez@empresa.com» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando apunta la devolución de «Portátil 07»
    Entonces recibe 409 con «El equipo no está prestado» y «Portátil 07» sigue reservado a nombre de «lucia.gomez@empresa.com»

  @HU-GES-04-3 @negativo
  Escenario: HU-GES-04 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando envía `POST /api/equipos/no-existe/devolucion`
    Entonces recibe 404 con «No existe el equipo»
