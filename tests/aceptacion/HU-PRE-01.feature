# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Dar de alta un equipo
  Como técnico de IT, quiero dar de alta un equipo con su nombre, para que los empleados puedan verlo y pedirlo.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado un técnico de IT y ningún equipo llamado «Portátil 07»
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe 201 con el nombre «Portátil 07» y el estado «disponible»; la respuesta incluye el `id` del equipo

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado un técnico de IT
    Cuando envía POST /api/equipos con `{}`
    Entonces recibe 400 con {"error": "Falta el nombre del equipo"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado ya existe el equipo «Portátil 07»
    Cuando un técnico de IT da de alta « portátil 07 »
    Entonces recibe 409 con {"error": "Ya hay un equipo con ese nombre"}

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado un técnico de IT
    Cuando da de alta un equipo con el nombre vacío
    Entonces recibe 400 con {"error": "Falta el nombre del equipo"}
