# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-05
Característica: Ver mis equipos y cuándo los devuelvo
  Como empleado, quiero ver una lista solo con los equipos que tengo reservados o prestados a mi nombre, con su fecha de devolución, para saber qué tengo y qué debo devolver antes sin buscar mi correo entre todos los equipos.

  @HU-SOL-05-1 @positivo
  Escenario: HU-SOL-05 criterio 1 (positivo)
    Dado el empleado «luis.gomez@empresa.com», con el «Monitor 03» prestado a su nombre hasta el 20 de noviembre de 2099 y el «Portátil 08» reservado a su nombre hasta el 10 de noviembre de 2099, el «Portátil 09» prestado a «ana.perez@empresa.com» y el «Proyector 02» disponible
    Cuando abre la pantalla de equipos
    Entonces ve en «Mis equipos», en este orden, solo el «Portátil 08» en estado «reservado» con la devolución «2099-11-10» y el «Monitor 03» en estado «prestado» con la devolución «2099-11-20»

  @HU-SOL-05-2 @positivo
  Escenario: HU-SOL-05 criterio 2 (positivo)
    Dado el empleado «luis.gomez@empresa.com» y el «Monitor 03» prestado en el mostrador a «Luis.Gomez@empresa.com» hasta el 20 de noviembre de 2099
    Cuando abre la pantalla de equipos
    Entonces ve en «Mis equipos» el «Monitor 03» con la devolución «2099-11-20»

  @HU-SOL-05-3 @positivo
  Escenario: HU-SOL-05 criterio 3 (positivo)
    Dado el empleado «luis.gomez@empresa.com», con el «Portátil 07» y el «Monitor 03» prestados a su nombre hasta el 20 de noviembre de 2099
    Cuando abre la pantalla de equipos
    Entonces ve en «Mis equipos», en este orden, el «Monitor 03» y el «Portátil 07»

  @HU-SOL-05-4 @positivo
  Escenario: HU-SOL-05 criterio 4 (positivo)
    Dado el empleado «luis.gomez@empresa.com» en la pantalla de equipos, con el «Monitor 03» prestado a su nombre hasta el 20 de noviembre de 2099 y el «Portátil 07» disponible
    Cuando pide el «Portátil 07» con la devolución «2099-11-10»
    Entonces ve en «Mis equipos», sin volver a cargar la pantalla y en este orden, el «Portátil 07» en estado «reservado» y el «Monitor 03» en estado «prestado»

  @HU-SOL-05-5 @positivo
  Escenario: HU-SOL-05 criterio 5 (positivo)
    Dado el empleado «luis.gomez@empresa.com» en la pantalla de equipos, con el «Portátil 07» reservado a su nombre como único equipo suyo
    Cuando anula su reserva del «Portátil 07»
    Entonces ve en «Mis equipos», sin volver a cargar la pantalla, ningún equipo y el texto «No tienes ningún equipo reservado ni prestado.»

  @HU-SOL-05-6 @negativo
  Escenario: HU-SOL-05 criterio 6 (negativo)
    Dado el empleado «luis.gomez@empresa.com» sin ningún equipo a su nombre y el «Portátil 09» prestado a «ana.perez@empresa.com»
    Cuando abre la pantalla de equipos
    Entonces no ve ningún equipo en «Mis equipos», lee «No tienes ningún equipo reservado ni prestado.» y sigue viendo el «Portátil 09» en la lista de todos los equipos
