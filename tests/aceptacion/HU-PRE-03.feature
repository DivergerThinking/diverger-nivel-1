# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-03
Característica: Entregar un equipo reservado
  Como responsable de IT, quiero marcar como entregado un equipo que un empleado había pedido, para que conste quién se lo lleva y hasta cuándo, con los datos de su solicitud.

  @HU-PRE-03-1 @positivo
  Escenario: HU-PRE-03 criterio 1 (positivo)
    Dado una cuenta de IT y el «Portátil 07» reservado por ana.perez@empresa.com hasta el 2026-12-20
    Cuando envía POST /api/equipos/{id}/entrega
    Entonces recibe 200 con el equipo en estado prestado, persona ana.perez@empresa.com y devolucion 2026-12-20

  @HU-PRE-03-2 @negativo
  Escenario: HU-PRE-03 criterio 2 (negativo)
    Dado una cuenta de IT y el «Portátil 07» disponible
    Cuando envía POST /api/equipos/{id}/entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-PRE-03-3 @negativo
  Escenario: HU-PRE-03 criterio 3 (negativo)
    Dado una cuenta de IT y ningún equipo con el id «no-existe»
    Cuando envía POST /api/equipos/no-existe/entrega
    Entonces recibe 404 con {"error": "No existe el equipo"}
