# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-GES-04
Característica: Apuntar la devolución de un equipo
  Como técnico de IT, quiero apuntar que un equipo prestado se ha devuelto, para que vuelva a estar libre para el siguiente empleado.

  @HU-GES-04-1 @positivo
  Escenario: HU-GES-04 criterio 1 (positivo)
    Dado un técnico de IT y «Monitor 02» prestado a luis.gomez@empresa.com
    Cuando apunta su devolución
    Entonces recibe 200 y el equipo queda disponible, sin persona ni devolución

  @HU-GES-04-2 @negativo
  Escenario: HU-GES-04 criterio 2 (negativo)
    Dado un técnico de IT y «Monitor 02» disponible
    Cuando apunta su devolución
    Entonces recibe 409 con «El equipo no está prestado»

  @HU-GES-04-3 @negativo
  Escenario: HU-GES-04 criterio 3 (negativo)
    Dado un técnico de IT
    Cuando apunta la devolución del equipo con id «no-existe»
    Entonces recibe 404 con «No existe el equipo»

  @HU-GES-04-4 @negativo
  Escenario: HU-GES-04 criterio 4 (negativo)
    Dado una empleada que no está en CORREOS_IT y «Monitor 02» prestado
    Cuando apunta su devolución
    Entonces recibe 403 con «Solo IT puede hacer esto.»
