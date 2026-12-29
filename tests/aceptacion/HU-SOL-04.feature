# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-04
Característica: Buscar un equipo por su nombre
  Como empleado, quiero buscar un equipo en la lista escribiendo una parte de su nombre, para encontrar el que quiero sin recorrer toda la lista.

  @HU-SOL-04-1 @positivo
  Escenario: HU-SOL-04 criterio 1 (positivo)
    Dado un empleado en la pantalla de equipos, con el «Monitor 03» prestado, el «Monitor 04» disponible y el «Portátil 07» disponible
    Cuando escribe «monitor» en el campo «Buscar por nombre»
    Entonces ve en la lista, en este orden, solo el «Monitor 04» y el «Monitor 03», cada uno con su estado

  @HU-SOL-04-2 @positivo
  Escenario: HU-SOL-04 criterio 2 (positivo)
    Dado un empleado en la pantalla de equipos, con el «Monitor 03» y el «Portátil 07» disponibles
    Cuando escribe «NITOR» en el campo «Buscar por nombre»
    Entonces ve en la lista solo el «Monitor 03»

  @HU-SOL-04-3 @positivo
  Escenario: HU-SOL-04 criterio 3 (positivo)
    Dado un empleado en la pantalla de equipos, con el «Monitor 03» y el «Portátil 07» disponibles y la lista reducida al «Monitor 03» porque ha escrito «monitor»
    Cuando borra lo que ha escrito en el campo «Buscar por nombre»
    Entonces vuelve a ver en la lista, en este orden, el «Monitor 03» y el «Portátil 07»

  @HU-SOL-04-4 @positivo
  Escenario: HU-SOL-04 criterio 4 (positivo)
    Dado el empleado «luis.gomez@empresa.com» en la pantalla de equipos, con el «Monitor 03» y el «Portátil 07» disponibles y «monitor» escrito en el campo «Buscar por nombre»
    Cuando pide el «Monitor 03» con la devolución «2099-11-20»
    Entonces ve en la lista, sin volver a cargar la pantalla, solo el «Monitor 03», reservado a su nombre

  @HU-SOL-04-5 @negativo
  Escenario: HU-SOL-04 criterio 5 (negativo)
    Dado un empleado en la pantalla de equipos, con el «Monitor 03» y el «Portátil 07» como únicos equipos
    Cuando escribe «proyector» en el campo «Buscar por nombre»
    Entonces no ve ningún equipo en la lista y lee «Ningún equipo coincide con la búsqueda.»

  @HU-SOL-04-6 @negativo
  Escenario: HU-SOL-04 criterio 6 (negativo)
    Dado un empleado en la pantalla de equipos y ningún equipo dado de alta
    Cuando escribe «monitor» en el campo «Buscar por nombre»
    Entonces lee «Todavía no hay equipos.» y no «Ningún equipo coincide con la búsqueda.»
