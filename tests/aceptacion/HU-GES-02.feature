# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-GES-02
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero entregar un equipo reservado a quien lo pidió, para que conste quién lo tiene y hasta cuándo sin volver a apuntar sus datos.

  @HU-GES-02-1 @positivo
  Escenario: HU-GES-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» con estado `reservado` a nombre de «lucia.gomez@empresa.com» con devolución «2099-11-20» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando entrega «Portátil 07»
    Entonces recibe 200 y el equipo queda con `estado: "prestado"`, `persona: "lucia.gomez@empresa.com"` y `devolucion: "2099-11-20"`

  @HU-GES-02-2 @negativo
  Escenario: HU-GES-02 criterio 2 (negativo)
    Dado el equipo «Monitor 03» con estado `disponible` y una sesión de la cuenta de IT «it@empresa.com»
    Cuando entrega «Monitor 03»
    Entonces recibe 409 con «El equipo no está reservado» y «Monitor 03» sigue disponible

  @HU-GES-02-3 @negativo
  Escenario: HU-GES-02 criterio 3 (negativo)
    Dado ningún equipo con el id «no-existe» y una sesión de la cuenta de IT «it@empresa.com»
    Cuando envía `POST /api/equipos/no-existe/entrega`
    Entonces recibe 404 con «No existe el equipo»
