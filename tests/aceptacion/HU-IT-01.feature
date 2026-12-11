# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-IT-01
Característica: Dar de alta un equipo
  Como responsable de IT, quiero dar de alta un equipo con su nombre, para que los empleados lo vean y puedan pedirlo.

  @HU-IT-01-1 @positivo
  Escenario: HU-IT-01 criterio 1 (positivo)
    Dado ningún equipo llamado «Portátil 07»
    Cuando IT da de alta «Portátil 07»
    Entonces recibe 201 con el equipo «Portátil 07» en estado disponible

  @HU-IT-01-2 @negativo
  Escenario: HU-IT-01 criterio 2 (negativo)
    Dado el equipo «Portátil 07» ya dado de alta
    Cuando IT da de alta « portátil 07 »
    Entonces recibe 409 con {"error": "Ya hay un equipo con ese nombre"}

  @HU-IT-01-3 @negativo
  Escenario: HU-IT-01 criterio 3 (negativo)
    Dado una persona de IT
    Cuando da de alta un equipo con el nombre vacío
    Entonces recibe 400 con {"error": "Falta el nombre del equipo"}
