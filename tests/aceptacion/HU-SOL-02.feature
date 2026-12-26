# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-02
Característica: Pedir un equipo libre
  Como empleado, quiero pedir un equipo libre con la fecha en que lo devolveré, para tenerlo apartado a mi nombre sin escribir a IT.

  @HU-SOL-02-1 @positivo
  Escenario: HU-SOL-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y el empleado «luis.gomez@empresa.com» con sesión iniciada
    Cuando lo pide con la devolución «2099-11-20»
    Entonces recibe 201 con el equipo en estado «reservado», persona «luis.gomez@empresa.com» y devolución «2099-11-20»

  @HU-SOL-02-2 @negativo
  Escenario: HU-SOL-02 criterio 2 (negativo)
    Dado el «Portátil 07» disponible y hoy 26 de diciembre de 2026 en Madrid
    Cuando un empleado lo pide con la devolución «2026-12-20»
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-SOL-02-3 @negativo
  Escenario: HU-SOL-02 criterio 3 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un empleado lo pide con la devolución «2026-02-30»
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-SOL-02-4 @negativo
  Escenario: HU-SOL-02 criterio 4 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un empleado lo pide sin fecha de devolución
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}

  @HU-SOL-02-5 @negativo
  Escenario: HU-SOL-02 criterio 5 (negativo)
    Dado el «Portátil 07» reservado a «ana.perez@empresa.com»
    Cuando otro empleado lo pide con la devolución «2099-11-20»
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-SOL-02-6 @negativo
  Escenario: HU-SOL-02 criterio 6 (negativo)
    Dado el «Portátil 07» disponible y dos empleados que lo piden en el mismo momento
    Cuando llegan a la vez las dos solicitudes
    Entonces una recibe 201 y la otra 409 con {"error": "El equipo no está disponible"}, y el equipo queda reservado a una sola persona

  @HU-SOL-02-7 @negativo
  Escenario: HU-SOL-02 criterio 7 (negativo)
    Dado no existe ningún equipo con el id «no-existe»
    Cuando un empleado lo pide con la devolución «2099-11-20»
    Entonces recibe 404 con {"error": "No existe el equipo"}
