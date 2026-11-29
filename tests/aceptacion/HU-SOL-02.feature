# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-02
Característica: Pedir un equipo disponible
  Como empleado, quiero pedir un equipo disponible con la fecha en que lo devolveré, para tenerlo reservado a mi nombre sin escribir un correo a IT.

  @HU-SOL-02-1 @positivo
  Escenario: HU-SOL-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» con estado `disponible` y una sesión de la empleada «lucia.gomez@empresa.com»
    Cuando pide «Portátil 07» con la fecha de devolución «2099-11-20»
    Entonces recibe 201 y el equipo queda con `estado: "reservado"`, `persona: "lucia.gomez@empresa.com"` y `devolucion: "2099-11-20"`

  @HU-SOL-02-2 @negativo
  Escenario: HU-SOL-02 criterio 2 (negativo)
    Dado el equipo «Proyector 02» con estado `reservado` a nombre de «marcos.ruiz@empresa.com»
    Cuando la empleada «lucia.gomez@empresa.com» pide «Proyector 02» con la fecha de devolución «2099-11-20»
    Entonces recibe 409 con «El equipo no está disponible» y «Proyector 02» sigue reservado a nombre de «marcos.ruiz@empresa.com»

  @HU-SOL-02-3 @negativo
  Escenario: HU-SOL-02 criterio 3 (negativo)
    Dado el equipo «Monitor 03» con estado `prestado` a nombre de «ana.perez@empresa.com»
    Cuando la empleada «lucia.gomez@empresa.com» pide «Monitor 03» con la fecha de devolución «2099-11-20»
    Entonces recibe 409 con «El equipo no está disponible» y «Monitor 03» sigue prestado a «ana.perez@empresa.com»

  @HU-SOL-02-4 @negativo
  Escenario: HU-SOL-02 criterio 4 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando la empleada «lucia.gomez@empresa.com» envía `POST /api/equipos/no-existe/solicitud` con `{"devolucion": "2099-11-20"}`
    Entonces recibe 404 con «No existe el equipo» y no se crea ninguna reserva
