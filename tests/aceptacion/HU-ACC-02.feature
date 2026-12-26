# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar a IT las operaciones de IT
  Como técnico de IT, quiero impedir que las cuentas que no son de IT hagan las operaciones marcadas «Solo IT», para que los equipos y préstamos solo cambien cuando lo hace IT.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con «it@empresa.com,inventario@empresa.com» y un técnico que entra como «IT@empresa.com»
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe 201 con el equipo «Portátil 07» en estado «disponible»

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado CORREOS_IT con «it@empresa.com» y un empleado que entra como «luis.gomez@empresa.com»
    Cuando intenta dar de alta el equipo «Portátil 07»
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado un empleado que no está en CORREOS_IT
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-4 @negativo
  Escenario: HU-ACC-02 criterio 4 (negativo)
    Dado un empleado que no está en CORREOS_IT y el «Portátil 07» reservado
    Cuando llama a POST /api/equipos/{id}/entrega
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-5 @negativo
  Escenario: HU-ACC-02 criterio 5 (negativo)
    Dado un empleado que no está en CORREOS_IT y el «Portátil 07» disponible
    Cuando llama a POST /api/equipos/{id}/prestamo
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-6 @negativo
  Escenario: HU-ACC-02 criterio 6 (negativo)
    Dado un empleado que no está en CORREOS_IT y el «Portátil 07» prestado
    Cuando llama a POST /api/equipos/{id}/devolucion
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-7 @negativo
  Escenario: HU-ACC-02 criterio 7 (negativo)
    Dado un empleado que no está en CORREOS_IT y el «Portátil 07» dado de alta
    Cuando llama a GET /api/equipos/{id}/historial
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
