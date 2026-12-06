# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-01
Característica: Dar de alta un equipo
  Como técnico de IT, quiero dar de alta un equipo con su nombre, para que los empleados lo vean disponible sin tener que preguntarme por correo.

  @HU-INV-01-1 @positivo
  Escenario: HU-INV-01 criterio 1 (positivo)
    Dado la cuenta it@empresa.com incluida en CORREOS_IT y ningún equipo llamado «Portátil 07»
    Cuando envía POST /api/equipos con {"nombre": "Portátil 07"}
    Entonces recibe 201 con el id, el nombre «Portátil 07» y el estado «disponible»

  @HU-INV-01-2 @positivo
  Escenario: HU-INV-01 criterio 2 (positivo)
    Dado CORREOS_IT contiene «IT@empresa.com» y la persona entra como it@empresa.com
    Cuando envía POST /api/equipos con {"nombre": "Monitor 03"}
    Entonces recibe 201 con el equipo «Monitor 03» en estado «disponible»

  @HU-INV-01-3 @negativo
  Escenario: HU-INV-01 criterio 3 (negativo)
    Dado ya existe el equipo «Portátil 07»
    Cuando IT envía POST /api/equipos con {"nombre": " portátil 07 "}
    Entonces recibe 409 con {"error": "Ya hay un equipo con ese nombre"}

  @HU-INV-01-4 @negativo
  Escenario: HU-INV-01 criterio 4 (negativo)
    Dado la cuenta it@empresa.com incluida en CORREOS_IT
    Cuando envía POST /api/equipos con {"nombre": ""}
    Entonces recibe 400 con {"error": "Falta el nombre del equipo"}

  @HU-INV-01-5 @negativo
  Escenario: HU-INV-01 criterio 5 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando envía POST /api/equipos con {"nombre": "Proyector 02"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y no se crea el equipo
