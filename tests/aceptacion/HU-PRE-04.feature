# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-04
Característica: Apuntar la devolución de un equipo
  Como responsable de IT, quiero apuntar la devolución de un equipo prestado, para que otra persona pueda pedirlo en cuanto vuelve.

  @HU-PRE-04-1 @positivo
  Escenario: HU-PRE-04 criterio 1 (positivo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» prestado a «ana.perez@empresa.com» hasta el «2099-11-20»
    Cuando apunta la devolución de «Portátil 07»
    Entonces recibe un 200 con el equipo en estado `disponible`, sin `persona` ni `devolucion`

  @HU-PRE-04-2 @negativo
  Escenario: HU-PRE-04 criterio 2 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Monitor 12» reservado por «luis.gomez@empresa.com»
    Cuando apunta la devolución de «Monitor 12»
    Entonces recibe un 409 con `{"error": "El equipo no está prestado"}` y el equipo sigue `reservado`

  @HU-PRE-04-3 @negativo
  Escenario: HU-PRE-04 criterio 3 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y ningún equipo con el id «no-existe»
    Cuando apunta la devolución del equipo «no-existe»
    Entonces recibe un 404 con `{"error": "No existe el equipo"}`

  @HU-PRE-04-4 @negativo
  Escenario: HU-PRE-04 criterio 4 (negativo)
    Dado la empleada «ana.perez@empresa.com», que no es de IT, y el equipo «Portátil 07» prestado a su nombre
    Cuando apunta la devolución de «Portátil 07»
    Entonces recibe un 403 con `{"error": "Solo IT puede hacer esto."}` y el equipo sigue `prestado`
