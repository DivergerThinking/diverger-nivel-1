# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SOL-01
Característica: Ver los equipos y su estado
  Como empleado, quiero ver los equipos de la oficina y su estado, para saber qué está libre sin preguntar a IT.

  @HU-SOL-01-1 @positivo
  Escenario: HU-SOL-01 criterio 1 (positivo)
    Dado el equipo «Portátil 07» con estado `disponible` y el equipo «Proyector 02» con estado `reservado` a nombre de «marcos.ruiz@empresa.com» con devolución «2099-11-20», y una sesión de la empleada «lucia.gomez@empresa.com»
    Cuando abre la lista de equipos
    Entonces ve «Portátil 07» como disponible, sin persona ni fecha, y «Proyector 02» como reservado, con «marcos.ruiz@empresa.com» y «2099-11-20»

  @HU-SOL-01-2 @positivo
  Escenario: HU-SOL-01 criterio 2 (positivo)
    Dado el equipo «Monitor 03» con estado `prestado` a nombre de «ana.perez@empresa.com» con devolución «2099-12-01»
    Cuando la empleada «lucia.gomez@empresa.com» envía `GET /api/equipos`
    Entonces recibe 200 y «Monitor 03» lleva `id`, `nombre`, `estado: "prestado"`, `persona: "ana.perez@empresa.com"` y `devolucion: "2099-12-01"`

  @HU-SOL-01-3 @negativo
  Escenario: HU-SOL-01 criterio 3 (negativo)
    Dado una persona sin sesión iniciada
    Cuando envía `GET /api/equipos`
    Entonces recibe 401 con `{"error": "Inicia sesión con Google."}` y no ve ningún equipo
