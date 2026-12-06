# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar las operaciones de IT a sus cuentas
  Como responsable de IT, quiero que solo las cuentas de la lista CORREOS_IT puedan hacer las operaciones de IT, para que ningún empleado dé de alta, entregue o preste equipos por su cuenta.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con «it@empresa.com,inventario@empresa.com» y un token de la cuenta de servicio inventario@empresa.com
    Cuando da de alta un equipo con POST /api/equipos y {"nombre": "Portátil 08"}
    Entonces recibe 201 con el equipo en estado disponible

  @HU-ACC-02-2 @positivo
  Escenario: HU-ACC-02 criterio 2 (positivo)
    Dado CORREOS_IT con «it@empresa.com» y un token de IT@Empresa.com
    Cuando pide GET /api/prestamos/vencidos
    Entonces recibe 200 con la lista de vencidos

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado CORREOS_IT con «it@empresa.com» y un token de ana.perez@empresa.com
    Cuando da de alta un equipo con POST /api/equipos y {"nombre": "Portátil 07"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y no se crea el equipo
