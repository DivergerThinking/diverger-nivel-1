# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar las operaciones de IT a las cuentas de IT
  Como técnico de IT, quiero limitar las operaciones de IT a las cuentas de la lista CORREOS_IT, para que ningún empleado cambie el estado de un equipo sin pasar por IT.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT vale «it@empresa.com,inventario@empresa.com» y la sesión es de IT@Empresa.com
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe 201 con el equipo en estado disponible

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado CORREOS_IT vale «it@empresa.com» y la sesión es de ana.perez@empresa.com
    Cuando pide GET /api/prestamos/vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado CORREOS_IT vale «it@empresa.com» y la sesión es de ana.perez@empresa.com
    Cuando envía POST /api/equipos con {"nombre": "Portátil 08"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el «Portátil 08» no se crea
