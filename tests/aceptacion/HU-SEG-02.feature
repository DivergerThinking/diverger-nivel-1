# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como responsable de IT, quiero consultar el historial de préstamos de un equipo, para averiguar quién lo ha tenido cuando surge una duda sobre él.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» con un préstamo ya devuelto de «ana.perez@empresa.com» hasta el «2099-11-20» y una reserva posterior de «luis.gomez@empresa.com» hasta el «2099-12-01»
    Cuando consulta el historial de «Portátil 07»
    Entonces recibe un 200 con dos préstamos: primero el de «luis.gomez@empresa.com», con la devolución «2099-12-01» y el estado `reservado`, y después el de «ana.perez@empresa.com», con la devolución «2099-11-20» y el estado `devuelto`

  @HU-SEG-02-2 @positivo
  Escenario: HU-SEG-02 criterio 2 (positivo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Monitor 12», que «luis.gomez@empresa.com» tiene prestado tras una solicitud ya entregada, hasta el «2099-11-20»
    Cuando consulta el historial de «Monitor 12»
    Entonces recibe un 200 con un solo préstamo, de «luis.gomez@empresa.com», con la devolución «2099-11-20» y el estado `prestado`

  @HU-SEG-02-3 @negativo
  Escenario: HU-SEG-02 criterio 3 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y ningún equipo con el id «no-existe»
    Cuando consulta el historial del equipo «no-existe»
    Entonces recibe un 404 con `{"error": "No existe el equipo"}`

  @HU-SEG-02-4 @negativo
  Escenario: HU-SEG-02 criterio 4 (negativo)
    Dado el empleado «luis.gomez@empresa.com», que no es de IT, y el equipo «Portátil 07» dado de alta
    Cuando consulta el historial de «Portátil 07»
    Entonces recibe un 403 con `{"error": "Solo IT puede hacer esto."}` y no ve ningún préstamo
