# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo libre indicando la fecha en que lo devolveré, para tenerlo reservado a mi nombre sin escribir a IT por correo.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el equipo «Portátil 07» disponible
    Cuando la empleada ana.perez@empresa.com lo pide con devolución 2099-11-20
    Entonces recibe 201 con el equipo reservado, persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el equipo «Portátil 07» reservado a luis.gomez@empresa.com
    Cuando la empleada ana.perez@empresa.com lo pide con devolución 2099-11-20
    Entonces recibe 409 con {"error": "El equipo no está disponible"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando la empleada ana.perez@empresa.com pide el equipo «no-existe» con devolución 2099-11-20
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-01-4 @positivo
  Escenario: HU-PRE-01 criterio 4 (positivo)
    Dado la cuenta de servicio del inventario, que está en CORREOS_IT, y el equipo «Monitor 03» disponible
    Cuando pide «Monitor 03» con devolución 2099-11-20
    Entonces recibe 201 con el equipo reservado a nombre del correo de la cuenta de servicio
