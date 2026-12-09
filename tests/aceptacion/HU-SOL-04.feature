# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-04
Característica: Validar la fecha de devolución al pedir
  Como empleado, quiero recibir un aviso cuando la fecha de devolución que pongo no vale, para corregirla en el momento y que IT no tenga reservas con fechas imposibles.

  @HU-SOL-04-1 @positivo
  Escenario: HU-SOL-04 criterio 1 (positivo)
    Dado hoy es 2026-12-09 en Madrid y el «Portátil 07» disponible
    Cuando el empleado luis.garcia@empresa.com pide la solicitud con {"devolucion": "2026-12-09"}
    Entonces recibe 201 con el equipo reservado y "devolucion": "2026-12-09"

  @HU-SOL-04-2 @negativo
  Escenario: HU-SOL-04 criterio 2 (negativo)
    Dado hoy es 2026-12-09 en Madrid y el «Portátil 07» disponible
    Cuando el empleado pide la solicitud con {"devolucion": "2026-12-08"}
    Entonces recibe 400 con {"error": "La fecha de devolución ya ha pasado"}

  @HU-SOL-04-3 @negativo
  Escenario: HU-SOL-04 criterio 3 (negativo)
    Dado el «Portátil 07» disponible
    Cuando el empleado pide la solicitud con {"devolucion": "2026-02-30"}
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-SOL-04-4 @negativo
  Escenario: HU-SOL-04 criterio 4 (negativo)
    Dado el «Portátil 07» disponible
    Cuando el empleado pide la solicitud con el cuerpo {}
    Entonces recibe 400 con {"error": "Falta la fecha de devolución"}
