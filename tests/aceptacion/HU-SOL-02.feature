# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-02
Característica: Impedir que dos personas se queden el mismo equipo
  Como empleado, quiero pedir un equipo que otra persona está pidiendo a la vez, para saber de inmediato si me lo quedo, sin esperar un equipo que ya tiene otra persona.

  @HU-SOL-02-1 @positivo
  Escenario: HU-SOL-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible
    Cuando llegan a la vez dos solicitudes, de ana.perez@empresa.com y de luis.gomez@empresa.com, con devolución 2099-11-20
    Entonces una recibe 201 con el equipo reservado y la otra recibe 409 con {"error": "El equipo no está disponible"}

  @HU-SOL-02-2 @negativo
  Escenario: HU-SOL-02 criterio 2 (negativo)
    Dado el «Portátil 07» disponible
    Cuando llegan a la vez una solicitud de ana.perez@empresa.com y un préstamo en el mostrador de IT a luis.gomez@empresa.com
    Entonces una recibe 201 y la otra recibe 409 con {"error": "El equipo no está disponible"}, y GET /api/equipos muestra el «Portátil 07» con una sola persona
