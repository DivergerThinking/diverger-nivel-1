# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-01
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos con su estado, primero los disponibles, para saber qué está libre sin preguntar a IT.

  @HU-SOL-01-1 @positivo
  Escenario: HU-SOL-01 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y el «Proyector 02» prestado a «ana.perez@empresa.com» hasta el 20 de noviembre de 2099
    Cuando un empleado consulta los equipos
    Entonces ve el «Portátil 07» en estado «disponible» y el «Proyector 02» en estado «prestado» con la persona «ana.perez@empresa.com» y la devolución «2099-11-20»; cada equipo de la respuesta lleva `id`, `nombre` y `estado`

  @HU-SOL-01-2 @positivo
  Escenario: HU-SOL-01 criterio 2 (positivo)
    Dado el «Portátil 07» disponible
    Cuando un empleado consulta los equipos
    Entonces el «Portátil 07» no muestra persona ni fecha de devolución

  @HU-SOL-01-3 @positivo
  Escenario: HU-SOL-01 criterio 3 (positivo)
    Dado el «Portátil 08» reservado a «luis.gomez@empresa.com» hasta el 20 de noviembre de 2099
    Cuando un empleado consulta los equipos
    Entonces ve el «Portátil 08» en estado «reservado» con la persona «luis.gomez@empresa.com» y la devolución «2099-11-20»

  @HU-SOL-01-4 @negativo
  Escenario: HU-SOL-01 criterio 4 (negativo)
    Dado un empleado con un token de Google caducado
    Cuando consulta GET /api/equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."} y ningún equipo

  @HU-SOL-01-5 @positivo
  Escenario: HU-SOL-01 criterio 5 (positivo)
    Dado el «Monitor 03» prestado, el «Portátil 07» disponible, el «Portátil 08» reservado, el «Portátil 09» prestado y el «Proyector 02» disponible
    Cuando un empleado abre la pantalla de equipos
    Entonces ve, en este orden, el «Portátil 07», el «Proyector 02», el «Monitor 03», el «Portátil 08» y el «Portátil 09»

  @HU-SOL-01-6 @positivo
  Escenario: HU-SOL-01 criterio 6 (positivo)
    Dado el empleado «luis.gomez@empresa.com» en la pantalla de equipos, con el «Monitor 03» y el «Proyector 02» disponibles y el «Portátil 08» prestado
    Cuando pide el «Monitor 03» con la devolución «2099-11-20»
    Entonces ve, sin volver a cargar la pantalla y en este orden, el «Proyector 02» disponible, el «Monitor 03» reservado a su nombre y el «Portátil 08» prestado

  @HU-SOL-01-7 @positivo
  Escenario: HU-SOL-01 criterio 7 (positivo)
    Dado el empleado «luis.gomez@empresa.com» en la pantalla de equipos, con el «Monitor 03» prestado, el «Portátil 07» reservado a su nombre y el «Proyector 02» disponible
    Cuando anula su reserva del «Portátil 07»
    Entonces ve, sin volver a cargar la pantalla y en este orden, el «Portátil 07» y el «Proyector 02» disponibles y el «Monitor 03» prestado

  @HU-SOL-01-8 @negativo
  Escenario: HU-SOL-01 criterio 8 (negativo)
    Dado el «Monitor 03» prestado a «ana.perez@empresa.com» hasta el 20 de noviembre de 2099 y el «Portátil 07» disponible
    Cuando el inventario de IT consulta GET /api/equipos
    Entonces recibe 200 con el «Monitor 03» antes que el «Portátil 07», por nombre como hasta ahora y sin poner primero los disponibles
