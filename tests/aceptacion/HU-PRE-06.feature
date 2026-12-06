# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-06
Característica: Validar la fecha de devolución de una solicitud
  Como empleado, quiero indicar la fecha de devolución al pedir un equipo, para que IT sepa desde el principio hasta cuándo lo tendré y detecte los vencidos.

  @HU-PRE-06-1 @positivo
  Escenario: HU-PRE-06 criterio 1 (positivo)
    Dado el 2026-12-06 en Madrid y el «Portátil 07» disponible
    Cuando un empleado lo pide con {"devolucion": "2026-12-06"}
    Entonces recibe 201 con el equipo reservado y devolucion 2026-12-06

  @HU-PRE-06-2 @negativo
  Escenario: HU-PRE-06 criterio 2 (negativo)
    Dado el 2026-12-06 en Madrid y el «Portátil 07» disponible
    Cuando un empleado lo pide con {"devolucion": "2026-12-05"}
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"} y el equipo sigue disponible

  @HU-PRE-06-3 @negativo
  Escenario: HU-PRE-06 criterio 3 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un empleado lo pide con {"devolucion": "2027-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-06-4 @negativo
  Escenario: HU-PRE-06 criterio 4 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un empleado lo pide con {}
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}
