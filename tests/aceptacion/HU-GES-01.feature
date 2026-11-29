# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-GES-01
Característica: Dar de alta un equipo
  Como técnico de IT, quiero dar de alta un equipo con su nombre, para que los empleados lo vean disponible y puedan pedirlo.

  @HU-GES-01-1 @positivo
  Escenario: HU-GES-01 criterio 1 (positivo)
    Dado una sesión de la cuenta de IT «it@empresa.com» y ningún equipo con el nombre «Portátil 07»
    Cuando da de alta un equipo con el nombre «Portátil 07»
    Entonces recibe 201 con `id`, `nombre: "Portátil 07"` y `estado: "disponible"`, y «Portátil 07» aparece en la lista de equipos

  @HU-GES-01-2 @negativo
  Escenario: HU-GES-01 criterio 2 (negativo)
    Dado una sesión de la cuenta de IT «it@empresa.com»
    Cuando da de alta un equipo con el nombre vacío
    Entonces recibe 400 con «Falta el nombre del equipo» y no se crea ningún equipo

  @HU-GES-01-3 @negativo
  Escenario: HU-GES-01 criterio 3 (negativo)
    Dado una sesión de la cuenta de IT «it@empresa.com» y el equipo «Portátil 07» dado de alta
    Cuando da de alta un equipo con el nombre « portátil 07 »
    Entonces recibe 409 con «Ya hay un equipo con ese nombre» y la lista sigue con un solo «Portátil 07»
