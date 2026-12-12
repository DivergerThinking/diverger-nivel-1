# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-05
Característica: Validar la fecha de devolución de una solicitud
  Como empleado, quiero recibir un aviso claro si la fecha de devolución de mi solicitud es incorrecta, para corregirla en el momento sin tener que preguntar a IT.

  @HU-PRE-05-1 @positivo
  Escenario: HU-PRE-05 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y hoy 2026-12-12 en Madrid
    Cuando un empleado envía la solicitud con {"devolucion": "2026-12-12"}
    Entonces recibe 201 con el equipo reservado y devolución 2026-12-12

  @HU-PRE-05-2 @negativo
  Escenario: HU-PRE-05 criterio 2 (negativo)
    Dado el «Portátil 07» disponible y hoy 2026-12-12 en Madrid
    Cuando un empleado envía la solicitud con {"devolucion": "2026-12-11"}
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-PRE-05-3 @negativo
  Escenario: HU-PRE-05 criterio 3 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un empleado envía la solicitud con {"devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-05-4 @negativo
  Escenario: HU-PRE-05 criterio 4 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un empleado envía la solicitud con {}
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}
