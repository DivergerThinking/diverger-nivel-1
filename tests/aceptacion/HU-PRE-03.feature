# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Prestar un equipo en el mostrador
  Como técnico de IT, quiero prestar directamente un equipo a quien viene al mostrador, para apuntar el préstamo en el momento, aunque la persona no lo haya pedido antes.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado el equipo «Monitor 03» disponible
    Cuando un técnico de IT se lo presta a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 201 con el equipo prestado a ana.perez@empresa.com con devolución 2099-11-20

  @HU-PRE-03-2 @positivo
  Escenario: HU-PRE-03 criterio 2 (positivo)
    Dado hoy es 2026-12-19 en Madrid y el equipo «Monitor 03» disponible
    Cuando un técnico de IT se lo presta a ana.perez@empresa.com con devolución 2026-12-10
    Entonces recibe 201 y el préstamo aparece entre los vencidos

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado el equipo «Monitor 03» reservado a luis.gomez@empresa.com
    Cuando un técnico de IT se lo presta a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-03-4 @negativo
  Escenario: HU-PRE-03 criterio 4 (negativo)
    Dado el equipo «Monitor 03» disponible
    Cuando un técnico de IT lo presta con devolución 2099-11-20 sin indicar la persona
    Entonces recibe 400 con {"error": "Faltan la persona o la fecha de devolución"}

  @HU-PRE-03-5 @negativo
  Escenario: HU-PRE-03 criterio 5 (negativo)
    Dado el equipo «Monitor 03» disponible
    Cuando un técnico de IT se lo presta a ana.perez@empresa.com con devolución 2026-02-30
    Entonces recibe 400 con {"error": "La fecha de devolución no es válida"}

  @HU-PRE-03-6 @negativo
  Escenario: HU-PRE-03 criterio 6 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT presta el equipo «no-existe» a ana.perez@empresa.com con devolución 2099-11-20
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-03-7 @negativo
  Escenario: HU-PRE-03 criterio 7 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT, y el equipo «Monitor 03» disponible
    Cuando intenta prestárselo a luis.gomez@empresa.com con devolución 2099-11-20
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue disponible
