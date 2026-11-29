# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar a IT las operaciones de IT
  Como técnico de IT, quiero hacer en exclusiva las operaciones marcadas «Solo IT», para que ningún empleado dé de alta, entregue o recoja equipos por su cuenta.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado la variable `CORREOS_IT` con «it@empresa.com,soporte@empresa.com» y una sesión de la cuenta «IT@Empresa.com»
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe 201 y el equipo «Portátil 07» queda con estado `disponible`

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado la variable `CORREOS_IT` con «it@empresa.com,soporte@empresa.com» y una sesión de la empleada «lucia.gomez@empresa.com»
    Cuando envía `POST /api/equipos` con `{"nombre": "Portátil 08"}`
    Entonces recibe 403 con `{"error": "Solo IT puede hacer esto."}` y el equipo «Portátil 08» no se crea

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado el equipo «Portátil 07» con estado `reservado` a nombre de «lucia.gomez@empresa.com» y una sesión de la empleada «lucia.gomez@empresa.com», que no está en `CORREOS_IT`
    Cuando envía `POST /api/equipos/{id}/entrega` de «Portátil 07»
    Entonces recibe 403 con `{"error": "Solo IT puede hacer esto."}` y «Portátil 07» sigue reservado

  @HU-ACC-02-4 @negativo
  Escenario: HU-ACC-02 criterio 4 (negativo)
    Dado el equipo «Monitor 03» con estado `prestado` a «marcos.ruiz@empresa.com» y una sesión del empleado «marcos.ruiz@empresa.com», que no está en `CORREOS_IT`
    Cuando envía `POST /api/equipos/{id}/devolucion` de «Monitor 03»
    Entonces recibe 403 con `{"error": "Solo IT puede hacer esto."}` y «Monitor 03» sigue prestado
