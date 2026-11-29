# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-GES-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar un equipo disponible a quien viene a pedirlo al mostrador, para que también esos préstamos queden apuntados en la aplicación, aunque los registre con retraso.

  @HU-GES-03-1 @positivo
  Escenario: HU-GES-03 criterio 1 (positivo)
    Dado el equipo «Monitor 03» con estado `disponible` y una sesión de la cuenta de IT «it@empresa.com»
    Cuando presta «Monitor 03» a «ana.perez@empresa.com» con la fecha de devolución «2099-11-20»
    Entonces recibe 201 y el equipo queda con `estado: "prestado"`, `persona: "ana.perez@empresa.com"` y `devolucion: "2099-11-20"`

  @HU-GES-03-2 @positivo
  Escenario: HU-GES-03 criterio 2 (positivo)
    Dado el 29 de noviembre de 2026 en Madrid, el equipo «Proyector 02» con estado `disponible` y una sesión de la cuenta de IT «it@empresa.com»
    Cuando presta «Proyector 02» a «ana.perez@empresa.com» con la fecha de devolución «2026-11-20»
    Entonces recibe 201 y «Proyector 02» aparece en la lista de préstamos vencidos

  @HU-GES-03-3 @negativo
  Escenario: HU-GES-03 criterio 3 (negativo)
    Dado el equipo «Monitor 03» con estado `disponible` y una sesión de la cuenta de IT «it@empresa.com»
    Cuando presta «Monitor 03» con la fecha de devolución «2099-11-20» y sin persona
    Entonces recibe 400 con «Faltan la persona o la fecha de devolución» y «Monitor 03» sigue disponible

  @HU-GES-03-4 @negativo
  Escenario: HU-GES-03 criterio 4 (negativo)
    Dado el equipo «Monitor 03» con estado `disponible` y una sesión de la cuenta de IT «it@empresa.com»
    Cuando presta «Monitor 03» a «ana.perez@empresa.com» con la fecha de devolución «2026-02-30»
    Entonces recibe 400 con «La fecha de devolución no es válida» y «Monitor 03» sigue disponible

  @HU-GES-03-5 @negativo
  Escenario: HU-GES-03 criterio 5 (negativo)
    Dado el equipo «Portátil 07» con estado `reservado` a nombre de «lucia.gomez@empresa.com» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando presta «Portátil 07» a «ana.perez@empresa.com» con la fecha de devolución «2099-11-20»
    Entonces recibe 409 con «El equipo no está disponible» y «Portátil 07» sigue reservado a nombre de «lucia.gomez@empresa.com»

  @HU-GES-03-6 @negativo
  Escenario: HU-GES-03 criterio 6 (negativo)
    Dado ningún equipo con el id «no-existe» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando envía `POST /api/equipos/no-existe/prestamo` con `{"persona": "ana.perez@empresa.com", "devolucion": "2099-11-20"}`
    Entonces recibe 404 con «No existe el equipo»
