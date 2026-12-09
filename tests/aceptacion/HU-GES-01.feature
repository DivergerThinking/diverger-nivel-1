# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-GES-01
Característica: Dar de alta un equipo
  Como técnico de IT, quiero dar de alta un equipo con su nombre, para que los empleados puedan verlo y pedirlo.

  @HU-GES-01-1 @positivo
  Escenario: HU-GES-01 criterio 1 (positivo)
    Dado un técnico de IT y ningún equipo llamado «Portátil 07»
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe 201 con el equipo «Portátil 07» en estado disponible

  @HU-GES-01-2 @negativo
  Escenario: HU-GES-01 criterio 2 (negativo)
    Dado un técnico de IT y el equipo «Portátil 07» ya dado de alta
    Cuando da de alta el equipo « portátil 07 »
    Entonces recibe 409 con «Ya hay un equipo con ese nombre»

  @HU-GES-01-3 @negativo
  Escenario: HU-GES-01 criterio 3 (negativo)
    Dado un técnico de IT
    Cuando da de alta un equipo con nombre vacío
    Entonces recibe 400 con «Falta el nombre del equipo»

  @HU-GES-01-4 @negativo
  Escenario: HU-GES-01 criterio 4 (negativo)
    Dado una empleada que no está en CORREOS_IT
    Cuando da de alta el equipo «Portátil 08»
    Entonces recibe 403 con «Solo IT puede hacer esto.»
