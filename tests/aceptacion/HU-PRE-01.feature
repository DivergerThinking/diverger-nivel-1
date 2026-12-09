# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-01
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero entregar un equipo reservado a quien lo pidió, para que conste como prestado a esa persona con la fecha de devolución que eligió.

  @HU-PRE-01-1 @positivo
  Escenario: HU-PRE-01 criterio 1 (positivo)
    Dado el equipo «Portátil 07» reservado a ana.perez@empresa.com con devolución 2099-11-20
    Cuando un técnico de IT envía POST /api/equipos/{id}/entrega
    Entonces recibe 200 con el equipo en estado «prestado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-01-2 @negativo
  Escenario: HU-PRE-01 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando un técnico de IT envía POST /api/equipos/{id}/entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-PRE-01-3 @negativo
  Escenario: HU-PRE-01 criterio 3 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT, y el «Portátil 07» reservado a su nombre
    Cuando envía POST /api/equipos/{id}/entrega
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-PRE-01-4 @negativo
  Escenario: HU-PRE-01 criterio 4 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT envía POST /api/equipos/no-existe/entrega
    Entonces recibe 404 con {"error": "No existe el equipo"}
