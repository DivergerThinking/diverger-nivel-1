# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-01
Característica: Dar de alta un equipo
  Como técnico de IT, quiero dar de alta un equipo con su nombre, para que los empleados lo vean y puedan pedirlo sin escribir a IT.

  @HU-INV-01-1 @positivo
  Escenario: HU-INV-01 criterio 1 (positivo)
    Dado un técnico de IT y ningún equipo llamado «Portátil 07»
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe 201 con el id, el nombre «Portátil 07» y el estado disponible

  @HU-INV-01-2 @negativo
  Escenario: HU-INV-01 criterio 2 (negativo)
    Dado un técnico de IT y el equipo «Portátil 07» ya dado de alta
    Cuando da de alta el equipo « portátil 07 »
    Entonces recibe 409 con {"error": "Ya hay un equipo con ese nombre"}

  @HU-INV-01-3 @negativo
  Escenario: HU-INV-01 criterio 3 (negativo)
    Dado un técnico de IT
    Cuando da de alta un equipo con el nombre vacío
    Entonces recibe 400 con {"error": "Falta el nombre del equipo"}

  @HU-INV-01-4 @negativo
  Escenario: HU-INV-01 criterio 4 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando da de alta el equipo «Portátil 08»
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo no se crea
