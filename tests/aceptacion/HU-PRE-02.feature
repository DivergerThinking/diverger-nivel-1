# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-PRE-02
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero marcar como entregado un equipo reservado, para que conste quién se lo ha llevado y hasta cuándo, con los datos de su solicitud.

  @HU-PRE-02-1 @positivo
  Escenario: HU-PRE-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» reservado por ana.perez@empresa.com hasta el 2099-11-20
    Cuando IT envía POST /api/equipos/{id}/entrega
    Entonces recibe 200 con el equipo en estado «prestado», persona ana.perez@empresa.com y devolución 2099-11-20

  @HU-PRE-02-2 @negativo
  Escenario: HU-PRE-02 criterio 2 (negativo)
    Dado el equipo «Portátil 07» disponible
    Cuando IT envía POST /api/equipos/{id}/entrega
    Entonces recibe 409 con {"error": "El equipo no está reservado"}

  @HU-PRE-02-3 @negativo
  Escenario: HU-PRE-02 criterio 3 (negativo)
    Dado el equipo «Portátil 07» reservado por ana.perez@empresa.com
    Cuando la propia ana.perez@empresa.com, que no está en CORREOS_IT, envía POST /api/equipos/{id}/entrega
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue reservado

  @HU-PRE-02-4 @negativo
  Escenario: HU-PRE-02 criterio 4 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando IT envía POST /api/equipos/no-existe/entrega
    Entonces recibe 404 con {"error": "No existe el equipo"}
