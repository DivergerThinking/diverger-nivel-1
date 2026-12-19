# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero entregar un equipo reservado a quien lo pidió, para que conste como prestado con la persona y la fecha de la solicitud.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» reservado a ana.perez@empresa.com con devolución 2099-11-20
    Cuando un técnico de IT lo entrega
    Entonces recibe 200 con el equipo prestado a ana.perez@empresa.com con devolución 2099-11-20

  @HU-PRE-02-2 @negativo
  Escenario: HU-PRE-02 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando un técnico de IT lo entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-PRE-02-3 @negativo
  Escenario: HU-PRE-02 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT entrega el equipo «no-existe»
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-02-4 @negativo
  Escenario: HU-PRE-02 criterio 4 (negativo)
    Dado el equipo «Portátil 07» reservado a ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando ana.perez@empresa.com intenta entregárselo
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue reservado
