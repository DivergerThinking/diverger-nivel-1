# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar las operaciones de IT a las cuentas de IT
  Como técnico de IT, quiero configurar en CORREOS_IT las cuentas que pueden hacer las operaciones de IT, para que un empleado no pueda alterar el inventario ni los préstamos.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con «it@empresa.com,inventario@empresa.com» y una sesión de IT@empresa.com
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con la lista de vencidos

  @HU-ACC-02-2 @positivo
  Escenario: HU-ACC-02 criterio 2 (positivo)
    Dado CORREOS_IT con «it@empresa.com,inventario@empresa.com» y un token de la cuenta de servicio inventario@empresa.com
    Cuando envía POST /api/equipos con {"nombre": "Monitor 02"}
    Entonces recibe 201 con el equipo «Monitor 02» en estado «disponible»

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado CORREOS_IT con «it@empresa.com» y una sesión de ana.perez@empresa.com
    Cuando envía POST /api/equipos con {"nombre": "Portátil 07"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y no se crea ningún equipo
