# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-03
Característica: Anular mi reserva
  Como empleado, quiero anular mi reserva de un equipo mientras IT no me lo haya entregado, para que el equipo quede libre para los demás sin tener que escribir a IT.

  @HU-SOL-03-1 @positivo
  Escenario: HU-SOL-03 criterio 1 (positivo)
    Dado el «Portátil 07» reservado a «luis.gomez@empresa.com» con devolución «2099-11-20»
    Cuando «luis.gomez@empresa.com» anula su reserva con POST /api/equipos/{id}/anulacion
    Entonces recibe 200 con el equipo en estado «disponible», sin persona ni devolución

  @HU-SOL-03-2 @positivo
  Escenario: HU-SOL-03 criterio 2 (positivo)
    Dado el «Portátil 07» con la reserva de «luis.gomez@empresa.com» ya anulada
    Cuando «ana.perez@empresa.com» lo pide con la devolución «2099-11-20»
    Entonces recibe 201 con el equipo en estado «reservado» y persona «ana.perez@empresa.com»

  @HU-SOL-03-3 @positivo
  Escenario: HU-SOL-03 criterio 3 (positivo)
    Dado el empleado «luis.gomez@empresa.com» en la pantalla de equipos, con el «Portátil 07» reservado a su nombre y el «Portátil 08» reservado a «ana.perez@empresa.com»
    Cuando elige entre sus reservas el «Portátil 07» y la anula
    Entonces ve el «Portátil 07» en estado «disponible» en la lista, y la pantalla no le ofrece anular la reserva del «Portátil 08»

  @HU-SOL-03-4 @positivo
  Escenario: HU-SOL-03 criterio 4 (positivo)
    Dado el «Portátil 07», sin préstamos anteriores, con la reserva de «luis.gomez@empresa.com» ya anulada
    Cuando un técnico de IT consulta su historial
    Entonces recibe 200 con la lista vacía, porque la reserva anulada no aparece

  @HU-SOL-03-5 @negativo
  Escenario: HU-SOL-03 criterio 5 (negativo)
    Dado el «Portátil 07» reservado a «ana.perez@empresa.com» con devolución «2099-11-20»
    Cuando «luis.gomez@empresa.com» intenta anular la reserva
    Entonces recibe 403 con {"error": "Solo puede anular la reserva quien la hizo"} y el equipo sigue reservado a «ana.perez@empresa.com»

  @HU-SOL-03-6 @negativo
  Escenario: HU-SOL-03 criterio 6 (negativo)
    Dado el «Portátil 07» reservado a «ana.perez@empresa.com» y un técnico de IT con la cuenta «it@empresa.com»
    Cuando el técnico de IT intenta anular la reserva
    Entonces recibe 403 con {"error": "Solo puede anular la reserva quien la hizo"} y el equipo sigue reservado a «ana.perez@empresa.com»

  @HU-SOL-03-7 @negativo
  Escenario: HU-SOL-03 criterio 7 (negativo)
    Dado el «Portátil 07» que «luis.gomez@empresa.com» reservó y que IT ya le ha entregado
    Cuando «luis.gomez@empresa.com» intenta anular la reserva
    Entonces recibe 409 con {"error": "El equipo no está reservado"} y el equipo sigue prestado a su nombre

  @HU-SOL-03-8 @negativo
  Escenario: HU-SOL-03 criterio 8 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un empleado intenta anular su reserva
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-SOL-03-9 @negativo
  Escenario: HU-SOL-03 criterio 9 (negativo)
    Dado el «Portátil 07» reservado a «luis.gomez@empresa.com»
    Cuando llegan a la vez su anulación y la entrega de IT
    Entonces una recibe 200 y la otra 409 con {"error": "El equipo no está reservado"}, y el equipo queda disponible si salió bien la anulación o prestado a «luis.gomez@empresa.com» si salió bien la entrega

  @HU-SOL-03-10 @negativo
  Escenario: HU-SOL-03 criterio 10 (negativo)
    Dado no existe ningún equipo con el id «no-existe»
    Cuando un empleado intenta anular su reserva
    Entonces recibe 404 con {"error": "No existe el equipo"}
