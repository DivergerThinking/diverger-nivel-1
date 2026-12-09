# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar las operaciones de IT a sus cuentas
  Como técnico de IT, quiero que solo las cuentas de CORREOS_IT puedan hacer las operaciones de IT, para evitar que un empleado dé de alta equipos o apunte préstamos que no le tocan.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con el valor «it@empresa.com,inventario@empresa.com» y un usuario con el token de IT@Empresa.com
    Cuando da de alta el equipo «Portátil 07» con POST /api/equipos
    Entonces recibe 201

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado CORREOS_IT con el valor «it@empresa.com» y la empleada ana.perez@empresa.com con sesión iniciada
    Cuando da de alta el equipo «Portátil 07» con POST /api/equipos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
