# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-IT-02
Característica: Entregar un equipo reservado
  Como responsable de IT, quiero entregar un equipo reservado a quien lo pidió, para que conste como prestado con la misma fecha de devolución sin volver a escribirla.

  @HU-IT-02-1 @positivo
  Escenario: HU-IT-02 criterio 1 (positivo)
    Dado el «Portátil 07» reservado por ana.perez@empresa.com hasta el 2099-11-20
    Cuando IT lo entrega
    Entonces recibe 200 y el equipo queda prestado a ana.perez@empresa.com con devolución 2099-11-20

  @HU-IT-02-2 @negativo
  Escenario: HU-IT-02 criterio 2 (negativo)
    Dado el «Portátil 07» disponible
    Cuando IT intenta entregarlo
    Entonces recibe 409 con {"error": "El equipo no está reservado"}
