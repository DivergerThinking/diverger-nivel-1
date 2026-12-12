# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Entregar un equipo reservado
  Como responsable de IT, quiero entregar a su solicitante un equipo reservado, para que conste como prestado con la fecha de devolución que pidió.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado el «Portátil 07» reservado a empleado1@empresa.com con devolución 2026-12-20
    Cuando un responsable de IT envía POST /api/equipos/{id}/entrega
    Entonces recibe 200 con el equipo en estado prestado, persona empleado1@empresa.com y devolución 2026-12-20

  @HU-PRE-02-2 @negativo
  Escenario: HU-PRE-02 criterio 2 (negativo)
    Dado el «Portátil 07» disponible
    Cuando un responsable de IT envía POST /api/equipos/{id}/entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-PRE-02-3 @negativo
  Escenario: HU-PRE-02 criterio 3 (negativo)
    Dado ningún equipo con el id "no-existe"
    Cuando un responsable de IT envía POST /api/equipos/no-existe/entrega
    Entonces recibe 404 con {"error": "No existe el equipo"}
