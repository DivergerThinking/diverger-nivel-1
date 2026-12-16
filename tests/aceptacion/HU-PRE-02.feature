# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Entregar un equipo reservado
  Como responsable de IT, quiero apuntar la entrega de un equipo reservado, para saber qué equipos han salido ya de IT y quién los tiene.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» reservado por «luis.gomez@empresa.com» hasta el «2099-11-20»
    Cuando entrega «Portátil 07»
    Entonces recibe un 200 con el equipo en estado `prestado`, la persona «luis.gomez@empresa.com» y la devolución «2099-11-20»

  @HU-PRE-02-2 @negativo
  Escenario: HU-PRE-02 criterio 2 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Monitor 12» en estado `disponible`
    Cuando entrega «Monitor 12»
    Entonces recibe un 409 con `{"error": "El equipo no está reservado"}` y el equipo sigue `disponible`

  @HU-PRE-02-3 @negativo
  Escenario: HU-PRE-02 criterio 3 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y ningún equipo con el id «no-existe»
    Cuando entrega el equipo «no-existe»
    Entonces recibe un 404 con `{"error": "No existe el equipo"}`

  @HU-PRE-02-4 @negativo
  Escenario: HU-PRE-02 criterio 4 (negativo)
    Dado el empleado «luis.gomez@empresa.com», que no es de IT, y el equipo «Portátil 07» reservado a su nombre
    Cuando entrega «Portátil 07»
    Entonces recibe un 403 con `{"error": "Solo IT puede hacer esto."}` y el equipo sigue `reservado`
