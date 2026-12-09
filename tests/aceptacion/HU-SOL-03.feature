# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-03
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero marcar como entregado un equipo reservado, para que conste quién se lo ha llevado y cuándo lo devuelve.

  @HU-SOL-03-1 @positivo
  Escenario: HU-SOL-03 criterio 1 (positivo)
    Dado el «Portátil 07» reservado a luis.garcia@empresa.com con devolución 2099-11-20
    Cuando el técnico de IT pide POST /api/equipos/{id}/entrega
    Entonces recibe 200 con el equipo en "estado": "prestado", "persona": "luis.garcia@empresa.com" y "devolucion": "2099-11-20"

  @HU-SOL-03-2 @negativo
  Escenario: HU-SOL-03 criterio 2 (negativo)
    Dado el «Portátil 07» disponible
    Cuando el técnico de IT pide POST /api/equipos/{id}/entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-SOL-03-3 @negativo
  Escenario: HU-SOL-03 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT pide POST /api/equipos/no-existe/entrega
    Entonces recibe 404 con {"error": "No existe el equipo"}
