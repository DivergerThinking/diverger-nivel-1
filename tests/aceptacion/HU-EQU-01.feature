# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-EQU-01
Característica: Dar de alta un equipo
  Como responsable de IT, quiero dar de alta un equipo con su nombre, para que los empleados sepan que existe sin consultar la hoja de cálculo.

  @HU-EQU-01-1 @positivo
  Escenario: HU-EQU-01 criterio 1 (positivo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y ningún equipo con el nombre «Portátil 07»
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe un 201 con un `id`, el nombre «Portátil 07» y el estado `disponible`

  @HU-EQU-01-2 @negativo
  Escenario: HU-EQU-01 criterio 2 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com» y el equipo «Portátil 07» dado de alta
    Cuando da de alta el equipo « portátil 07 »
    Entonces recibe un 409 con `{"error": "Ya hay un equipo con ese nombre"}` y sigue habiendo un solo «Portátil 07»

  @HU-EQU-01-3 @negativo
  Escenario: HU-EQU-01 criterio 3 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com»
    Cuando da de alta un equipo con el nombre vacío
    Entonces recibe un 400 con `{"error": "Falta el nombre del equipo"}` y no se crea ningún equipo

  @HU-EQU-01-4 @negativo
  Escenario: HU-EQU-01 criterio 4 (negativo)
    Dado la responsable de IT «marta.ruiz@empresa.com»
    Cuando llama a `POST /api/equipos` con `{}`
    Entonces recibe un 400 con `{"error": "Falta el nombre del equipo"}` y no se crea ningún equipo

  @HU-EQU-01-5 @negativo
  Escenario: HU-EQU-01 criterio 5 (negativo)
    Dado el empleado «luis.gomez@empresa.com», que no es de IT
    Cuando da de alta el equipo «Portátil 09»
    Entonces recibe un 403 con `{"error": "Solo IT puede hacer esto."}` y el equipo no se crea
