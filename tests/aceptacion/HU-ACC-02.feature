# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar las operaciones de IT a las cuentas de IT
  Como técnico de IT, quiero limitar las operaciones de IT a los correos de la variable CORREOS_IT, para evitar que un empleado dé de alta, entregue o preste equipos por su cuenta.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con el valor «it@empresa.com,inventario@empresa.com» y una sesión de IT@Empresa.com
    Cuando pide GET /api/prestamos/vencidos
    Entonces recibe 200 con la lista de préstamos vencidos

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado CORREOS_IT con el valor «it@empresa.com» y una sesión del empleado luis.garcia@empresa.com
    Cuando pide POST /api/equipos con {"nombre": "Portátil 07"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y no se crea el equipo

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado CORREOS_IT con el valor «it@empresa.com», una sesión del empleado luis.garcia@empresa.com y el «Portátil 07» reservado a ana.perez@empresa.com
    Cuando pide POST /api/equipos/{id}/entrega
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue reservado

  @HU-ACC-02-4 @negativo
  Escenario: HU-ACC-02 criterio 4 (negativo)
    Dado una sesión del empleado luis.garcia@empresa.com, que no está en CORREOS_IT, y el «Portátil 07» disponible
    Cuando pide POST /api/equipos/{id}/prestamo con {"persona": "luis.garcia@empresa.com", "devolucion": "2099-11-20"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue disponible

  @HU-ACC-02-5 @negativo
  Escenario: HU-ACC-02 criterio 5 (negativo)
    Dado una sesión del empleado luis.garcia@empresa.com, que no está en CORREOS_IT, y el «Portátil 07» prestado a ana.perez@empresa.com
    Cuando pide POST /api/equipos/{id}/devolucion
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo sigue prestado

  @HU-ACC-02-6 @negativo
  Escenario: HU-ACC-02 criterio 6 (negativo)
    Dado una sesión del empleado luis.garcia@empresa.com, que no está en CORREOS_IT
    Cuando pide GET /api/prestamos/vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-7 @negativo
  Escenario: HU-ACC-02 criterio 7 (negativo)
    Dado una sesión del empleado luis.garcia@empresa.com, que no está en CORREOS_IT, y el «Portátil 07» dado de alta
    Cuando pide GET /api/equipos/{id}/historial
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
