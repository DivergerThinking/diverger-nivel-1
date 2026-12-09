# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero entregar al empleado el equipo que tiene reservado, para saber en todo momento quién tiene cada equipo y hasta cuándo, para reclamarlo si vence.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado el «Portátil 07» reservado a ana.perez@empresa.com con devolución 2099-11-20
    Cuando un técnico de IT envía POST /api/equipos/{id}/entrega
    Entonces recibe 200 con el equipo en estado prestado, persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-02-2 @negativo
  Escenario: HU-PRE-02 criterio 2 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un técnico de IT envía la entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-PRE-02-3 @negativo
  Escenario: HU-PRE-02 criterio 3 (negativo)
    Dado ningún equipo con el id indicado
    Cuando un técnico de IT envía la entrega
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-PRE-02-4 @negativo
  Escenario: HU-PRE-02 criterio 4 (negativo)
    Dado el «Portátil 07» reservado a ana.perez@empresa.com
    Cuando ana.perez@empresa.com, que no está en CORREOS_IT, envía la entrega
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue reservado
